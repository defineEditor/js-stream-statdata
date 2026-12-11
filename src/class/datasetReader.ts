import fs from 'fs';
import {
    ItemDataArray,
    ItemDataObject,
    DatasetMetadata,
    UniqueValues,
    DataType,
    DatasetFileMetadata,
    ItemType,
    ItemDescription,
} from './../interfaces/datasetSas7BDat';
import Filter, { BasicFilter } from 'js-array-filter';
import {
    DatasetBindingAdapter,
    DatasetBindingFormat,
    detectDatasetBindingFormat,
    getDatasetBinding,
} from './datasetBindings';

type ReadRowsResult = {
    rows: ItemDataArray[];
    lastRow: number;
    endReached: boolean;
    totalFilteredRecords?: number;
};

type ColumnSelection = {
    requestedColumns: string[];
    requestedColumnsInDatasetOrder: string[];
    selectedMetadataColumns: ItemDescription[];
    isProjectedRead: boolean;
};

export type DatasetFormat =
    | DatasetBindingFormat
    | 'xpt-v5'
    | 'xpt-v8'
    | `dta-${number}`;

export type DatasetReaderOptions = {
    encoding?: BufferEncoding;
    checkExists?: boolean;
    format?: DatasetBindingFormat;
};

class DatasetReader {
    filePath: string;
    stats: fs.Stats | null;
    metadata: DatasetMetadata;
    currentPosition: number;
    allRowsRead: boolean;
    readonly format: DatasetBindingFormat;
    protected readonly binding: DatasetBindingAdapter;
    private metadataLoaded: boolean;
    private encoding: BufferEncoding;
    private detectedFormat?: DatasetFormat;

    constructor(filePath: string, options?: DatasetReaderOptions) {
        this.filePath = filePath;
        this.currentPosition = 0;
        const {
            encoding = 'utf8',
            checkExists = false,
            format = detectDatasetBindingFormat(filePath),
        } = options || {};
        this.encoding = encoding;
        this.format = format;
        this.binding = getDatasetBinding(format);

        this.allRowsRead = false;
        this.metadataLoaded = false;
        this.metadata = {
            datasetJSONCreationDateTime: '',
            datasetJSONVersion: '',
            records: -1,
            name: '',
            label: '',
            columns: [],
        };

        const validEncodings: BufferEncoding[] = [
            'ascii',
            'utf8',
            'utf16le',
            'ucs2',
            'base64',
            'latin1',
        ];

        if (!validEncodings.includes(this.encoding)) {
            throw new Error(`Unsupported encoding ${this.encoding}`);
        }

        if (!fs.existsSync(this.filePath)) {
            if (checkExists === true) {
                throw new Error(`Could not read file ${this.filePath}`);
            }
            this.stats = null;
        } else {
            this.stats = fs.statSync(this.filePath);
        }
    }

    private readFileHeader(maxBytes: number): Buffer | null {
        let fd: number | undefined;
        try {
            fd = fs.openSync(this.filePath, 'r');
            const buffer = Buffer.alloc(maxBytes);
            const bytesRead = fs.readSync(fd, buffer, 0, maxBytes, 0);
            return buffer.subarray(0, bytesRead);
        } catch {
            return null;
        } finally {
            if (fd !== undefined) {
                fs.closeSync(fd);
            }
        }
    }

    private detectXptFormat(): 'xpt' | 'xpt-v5' | 'xpt-v8' {
        const buffer = this.readFileHeader(80);
        if (buffer === null) {
            return 'xpt';
        }
        const header = buffer.toString('ascii');
        const match = header.match(
            /^HEADER RECORD\*{7}(LIBRARY|LIBV8)\s+HEADER RECORD!{7}/,
        );
        if (!match) {
            return 'xpt';
        }
        return match[1] === 'LIBV8' ? 'xpt-v8' : 'xpt-v5';
    }

    private detectDtaFormat(): 'dta' | `dta-${number}` {
        const header = this.readFileHeader(64);
        if (header === null || header.length < 10) {
            return 'dta';
        }
        if (header.toString('ascii', 0, 4) === '<sta') {
            const match = header
                .toString('ascii')
                .match(/^<stata_dta><header><release>(\d{3})<\/release>/);
            if (!match) {
                return 'dta';
            }
            const version = Number(match[1]);
            return version >= 117 && version <= 119 ? `dta-${version}` : 'dta';
        }
        const dsFormat = header[0];
        const byteOrder = header[1];
        if (
            dsFormat >= 104 &&
            dsFormat <= 115 &&
            (byteOrder === 1 || byteOrder === 2)
        ) {
            return `dta-${dsFormat}`;
        }
        return 'dta';
    }

    /**
     * Returns the dataset format used by this reader instance, distinguishing XPT (v5/v8) and DTA versions.
     */
    getFormat(): DatasetFormat {
        if (this.detectedFormat !== undefined) {
            return this.detectedFormat;
        }
        if (this.format === 'xpt') {
            const format = this.detectXptFormat();
            if (format !== 'xpt') {
                this.detectedFormat = format;
            }
            return format;
        }
        if (this.format === 'dta') {
            const format = this.detectDtaFormat();
            if (format !== 'dta') {
                this.detectedFormat = format;
            }
            return format;
        }
        this.detectedFormat = this.format;
        return this.detectedFormat;
    }

    private formatTimestamp(timestamp?: number): string {
        if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) {
            return '';
        }

        return new Date(timestamp * 1000).toISOString();
    }

    async getMetadata(forceReload?: boolean): Promise<DatasetMetadata> {
        if (this.metadataLoaded && !forceReload) {
            return this.metadata;
        }

        try {
            const metadata: DatasetFileMetadata = this.binding.getMetadata(
                this.filePath,
            );

            this.metadata = {
                datasetJSONCreationDateTime: this.formatTimestamp(
                    metadata.CreationDateTime,
                ),
                dbLastModifiedDateTime: this.formatTimestamp(
                    metadata.ModifiedDateTime,
                ),
                datasetJSONVersion: '',
                records: metadata.records,
                name: metadata.name || '',
                label: metadata.label || '',
                columns: metadata.columns.map((column) => {
                    const parsedColumn: ItemDescription = {
                        itemOID: column.itemOID,
                        name: column.name,
                        label: column.label || '',
                        length: column.length || 1,
                        dataType: 'string' as ItemType,
                    };
                    if (column.dataType) {
                        parsedColumn.dataType = this.mapSourceTypeToJsonType(
                            column.dataType,
                        );
                    }
                    if (column.displayFormat) {
                        parsedColumn.displayFormat = column.displayFormat;
                    }
                    return parsedColumn;
                }),
            };

            this.metadataLoaded = true;
            return this.metadata;
        } catch (error) {
            throw new Error(`Failed to read dataset metadata: ${error}`);
        }
    }

    private mapSourceTypeToJsonType(sourceType: string): ItemType {
        switch (sourceType.toLowerCase()) {
        case 'double':
            return 'double';
        case 'integer':
            return 'integer';
        case 'boolean':
            return 'boolean';
        case 'date':
            return 'date';
        case 'datetime':
            return 'datetime';
        case 'text':
            return 'string';
        default:
            return 'string';
        }
    }

    private async ensureMetadataLoaded(): Promise<void> {
        if (this.metadataLoaded === false) {
            await this.getMetadata();
        }
    }

    private validateGetDataParams(
        start: number,
        length: number,
        chunkSize: number,
    ): void {
        if (
            (typeof length === 'number' && length <= 0 && length !== -1) ||
            !Number.isInteger(chunkSize) ||
            chunkSize <= 0 ||
            start < 0 ||
            start > this.metadata.records
        ) {
            throw new Error('Invalid start/length parameter values');
        }
    }

    private normalizeFilter(filter?: Filter | BasicFilter): Filter | undefined {
        if (filter === undefined) {
            return undefined;
        }

        if (!Object.prototype.hasOwnProperty.call(filter, 'filterRow')) {
            return new Filter(
                'dataset-json1.1',
                this.metadata.columns,
                filter as BasicFilter,
            );
        }

        return filter as Filter;
    }

    private resolveColumnNames(columns: string[], label: string): string[] {
        const resolvedColumns: string[] = [];
        const missingColumns: string[] = [];

        columns.forEach((columnName) => {
            const matchedColumn = this.metadata.columns.find(
                (column) =>
                    column.name.toLowerCase() === columnName.toLowerCase(),
            );

            if (matchedColumn === undefined) {
                missingColumns.push(columnName);
            } else if (!resolvedColumns.includes(matchedColumn.name)) {
                resolvedColumns.push(matchedColumn.name);
            }
        });

        if (missingColumns.length > 0) {
            throw new Error(`${label} ${missingColumns.join(', ')} not found`);
        }

        return resolvedColumns;
    }

    private getColumnSelection(filterColumns: string[]): ColumnSelection {
        const requestedColumns =
            filterColumns.length > 0
                ? this.resolveColumnNames(filterColumns, 'Columns')
                : this.metadata.columns.map((column) => column.name);
        const requestedColumnsInDatasetOrder = this.metadata.columns
            .filter((column) => requestedColumns.includes(column.name))
            .map((column) => column.name);

        return {
            requestedColumns,
            requestedColumnsInDatasetOrder,
            selectedMetadataColumns: requestedColumns.map(
                (columnName) =>
                    this.metadata.columns.find(
                        (column) => column.name === columnName,
                    )!,
            ),
            isProjectedRead:
                requestedColumnsInDatasetOrder.length <
                this.metadata.columns.length,
        };
    }

    private reorderProjectedRows(
        rows: ItemDataArray[],
        requestedColumns: string[],
        requestedColumnsInDatasetOrder: string[],
    ): ItemDataArray[] {
        if (
            requestedColumnsInDatasetOrder.join(',') ===
            requestedColumns.join(',')
        ) {
            return rows;
        }

        return rows.map((row) =>
            requestedColumns.map((columnName) => {
                const datasetIndex =
                    requestedColumnsInDatasetOrder.indexOf(columnName);
                return row[datasetIndex];
            }),
        );
    }

    private convertRowsToObjects(
        rows: ItemDataArray[],
        selectedMetadataColumns: ItemDescription[],
    ): ItemDataObject[] {
        if (rows.length === 0) {
            return [];
        }

        const useDatasetIndexes =
            rows[0].length === this.metadata.columns.length;
        const datasetColumnIndexes = new Map(
            this.metadata.columns.map((column, index) => [column.name, index]),
        );
        const columnMappings = selectedMetadataColumns.map((column, index) => ({
            name: column.name,
            rowIndex: useDatasetIndexes
                ? (datasetColumnIndexes.get(column.name) ?? index)
                : index,
        }));

        return rows.map((row) => {
            const obj: ItemDataObject = {};
            for (let i = 0; i < columnMappings.length; i++) {
                const mapping = columnMappings[i];
                obj[mapping.name] = row[mapping.rowIndex];
            }
            return obj;
        });
    }

    private readProjectedRows(
        start: number,
        length: number,
        chunkSize: number,
        selectedColumns: string[],
    ): ReadRowsResult {
        const rows: ItemDataArray[] = [];
        const streamResult = this.binding.readStream(
            this.filePath,
            chunkSize,
            (chunkRows: ItemDataArray[]) => {
                if (length === -1) {
                    rows.push(...chunkRows);
                    return undefined;
                }

                const remainingRows = length - rows.length;
                const rowsToTake = Math.min(chunkRows.length, remainingRows);

                rows.push(...chunkRows.slice(0, rowsToTake));

                if (rows.length >= length) {
                    return rowsToTake;
                }

                return undefined;
            },
            start,
            selectedColumns,
        );

        return {
            rows,
            lastRow: streamResult.lastRow,
            endReached:
                streamResult.endReached &&
                streamResult.lastRow >= this.metadata.records - 1,
        };
    }

    private async readUnfilteredRows(
        start: number,
        length: number,
        effectiveChunkSize: number,
        selection: ColumnSelection,
    ): Promise<ReadRowsResult> {
        if (!selection.isProjectedRead) {
            const rows = (await this.binding.readAsync(
                this.filePath,
                start,
                length,
            )) as ItemDataArray[];

            return {
                rows,
                lastRow: start + rows.length - 1,
                endReached: start + rows.length >= this.metadata.records,
            };
        }

        const projectedResult = this.readProjectedRows(
            start,
            length,
            effectiveChunkSize,
            selection.requestedColumnsInDatasetOrder,
        );

        return {
            rows: this.reorderProjectedRows(
                projectedResult.rows,
                selection.requestedColumns,
                selection.requestedColumnsInDatasetOrder,
            ),
            lastRow: projectedResult.lastRow,
            endReached: projectedResult.endReached,
        };
    }

    private prepareProjectedFilter(filterClass: Filter): {
        filterProjectionColumns: string[];
        projectedFilter: Filter;
    } {
        const filterDefinition = filterClass.toBasicFilter();
        const allFilterVariables = filterDefinition.conditions.map(
            (condition) => condition.variable,
        );
        // Some conditions might have compareVariables
        filterDefinition.conditions.forEach((condition) => {
            if (condition.compareVariable) {
                allFilterVariables.push(condition.compareVariable);
            }
        });
        const resolvedFilterColumns = this.resolveColumnNames(
            allFilterVariables,
            'Filter columns',
        );
        const filterProjectionColumns = this.metadata.columns
            .filter((column) => resolvedFilterColumns.includes(column.name))
            .map((column) => column.name);
        const filterProjectionMetadata = filterProjectionColumns.map(
            (columnName) =>
                this.metadata.columns.find(
                    (column) => column.name === columnName,
                )!,
        );
        const projectedFilter = new Filter(
            'dataset-json1.1',
            filterProjectionMetadata,
            filterDefinition,
        );

        return {
            filterProjectionColumns,
            projectedFilter,
        };
    }

    private readFilteredRows(
        start: number,
        length: number,
        streamChunkSize: number,
        filterClass: Filter,
        selection: ColumnSelection,
        countFiltered: boolean,
    ): ReadRowsResult {
        const { filterProjectionColumns, projectedFilter } =
            this.prepareProjectedFilter(filterClass);
        const matchedRows: number[] = [];
        let totalFilteredRecords = 0;
        const streamResult = this.binding.readStream(
            this.filePath,
            streamChunkSize,
            (rows: ItemDataArray[], chunkStartRow: number) => {
                for (let index = 0; index < rows.length; index++) {
                    if (!projectedFilter.filterRow(rows[index])) {
                        continue;
                    }

                    const rowIndex = chunkStartRow + index;
                    totalFilteredRecords += 1;

                    if (
                        rowIndex >= start &&
                        (length === -1 || matchedRows.length < length)
                    ) {
                        matchedRows.push(rowIndex);
                    }

                    if (
                        !countFiltered &&
                        length !== -1 &&
                        matchedRows.length >= length
                    ) {
                        return index + 1;
                    }
                }

                return undefined;
            },
            countFiltered ? 0 : start,
            filterProjectionColumns,
        );

        const projectedRows =
            matchedRows.length > 0
                ? this.binding.readStream(
                    this.filePath,
                    selection.requestedColumnsInDatasetOrder,
                    matchedRows,
                    matchedRows[0],
                )
                : [];

        const limitReached = length !== -1 && matchedRows.length >= length;
        const lastRow = limitReached
            ? matchedRows[matchedRows.length - 1]
            : streamResult.lastRow;

        return {
            rows: this.reorderProjectedRows(
                projectedRows,
                selection.requestedColumns,
                selection.requestedColumnsInDatasetOrder,
            ),
            lastRow,
            endReached:
                streamResult.endReached &&
                lastRow >= this.metadata.records - 1,
            ...(countFiltered ? { totalFilteredRecords } : {}),
        };
    }

    async getData(props: {
        start?: number;
        length?: number;
        type?: DataType;
        filterColumns?: string[];
        filter?: Filter | BasicFilter;
        chunkSize?: number;
        countFiltered?: boolean;
    }): Promise<{
        data: (ItemDataArray | ItemDataObject)[];
        lastRow: number;
        endReached: boolean;
        totalFilteredRecords?: number;
    }> {
        await this.ensureMetadataLoaded();

        let { filterColumns = [] } = props;
        filterColumns = filterColumns.map((item) => item.toLowerCase());

        if (
            this.metadata.columns.length === 0 ||
            this.metadata.records === -1
        ) {
            return Promise.reject(
                new Error('Metadata is not loaded or there are no columns'),
            );
        }

        const {
            start = 0,
            length = -1,
            type = 'array',
            filter,
            chunkSize = 10000,
            countFiltered = false,
        } = props;

        try {
            this.validateGetDataParams(start, length, chunkSize);

            const filterClass = this.normalizeFilter(filter);
            const selection = this.getColumnSelection(filterColumns);
            const effectiveChunkSize =
                length === -1 ? chunkSize : Math.min(chunkSize, length);

            const readResult = filterClass
                ? this.readFilteredRows(
                    start,
                    length,
                    countFiltered ? chunkSize : effectiveChunkSize,
                    filterClass,
                    selection,
                    countFiltered,
                )
                : await this.readUnfilteredRows(
                    start,
                    length,
                    effectiveChunkSize,
                    selection,
                );

            const data =
                type === 'object'
                    ? this.convertRowsToObjects(
                        readResult.rows,
                        selection.selectedMetadataColumns,
                    )
                    : readResult.rows;

            const totalFilteredRecords = countFiltered
                ? (readResult.totalFilteredRecords ?? this.metadata.records)
                : undefined;

            return {
                data,
                lastRow: readResult.lastRow,
                endReached: readResult.endReached,
                ...(totalFilteredRecords !== undefined
                    ? { totalFilteredRecords }
                    : {}),
            };
        } catch (error) {
            throw new Error(`Failed to read dataset data: ${error}`);
        }
    }

    async countFilteredRecords(props?: {
        filter?: Filter | BasicFilter;
        chunkSize?: number;
    }): Promise<{
        totalFilteredRecords: number;
    }> {
        await this.ensureMetadataLoaded();

        if (
            this.metadata.columns.length === 0 ||
            this.metadata.records === -1
        ) {
            return Promise.reject(
                new Error('Metadata is not loaded or there are no columns'),
            );
        }

        const { filter, chunkSize = 10000 } = props || {};

        try {
            this.validateGetDataParams(0, -1, chunkSize);

            const filterClass = this.normalizeFilter(filter);
            if (!filterClass) {
                return {
                    totalFilteredRecords: this.metadata.records,
                };
            }

            const { filterProjectionColumns, projectedFilter } =
                this.prepareProjectedFilter(filterClass);

            let totalFilteredRecords = 0;
            this.binding.readStream(
                this.filePath,
                chunkSize,
                (rows: ItemDataArray[]) => {
                    for (let index = 0; index < rows.length; index++) {
                        if (projectedFilter.filterRow(rows[index])) {
                            totalFilteredRecords += 1;
                        }
                    }

                    return undefined;
                },
                0,
                filterProjectionColumns,
            );

            return {
                totalFilteredRecords,
            };
        } catch (error) {
            throw new Error(
                `Failed to count filtered dataset records: ${error}`,
            );
        }
    }

    async *readRecords(props?: {
        start?: number;
        bufferLength?: number;
        type?: DataType;
        filterColumns?: string[];
    }): AsyncGenerator<ItemDataArray | ItemDataObject, void, undefined> {
        await this.ensureMetadataLoaded();

        const {
            start = 0,
            bufferLength = 1000,
            type,
            filterColumns,
        } = props || {};
        let currentPosition = start;

        while (true) {
            const data = await this.getData({
                start: currentPosition,
                length: bufferLength,
                type,
                filterColumns,
            });

            if (!data.data || data.data.length === 0) {
                this.allRowsRead = true;
                break;
            }

            yield* data.data;

            currentPosition = data.lastRow + 1;

            if (currentPosition >= this.metadata.records) {
                this.allRowsRead = true;
                break;
            }
        }
    }

    async getUniqueValues(props: {
        columns: string[];
        limit?: number;
        addCount?: boolean;
        bufferLength?: number;
        sort?: boolean;
    }): Promise<UniqueValues> {
        const {
            limit = 0,
            bufferLength = 1000,
            sort = true,
            addCount = false,
        } = props;
        let { columns } = props;
        const result: UniqueValues = {};

        await this.ensureMetadataLoaded();

        const notFoundColumns: string[] = [];
        columns = columns.map((item) => {
            const column = this.metadata.columns.find(
                (metadataColumn) =>
                    metadataColumn.name.toLowerCase() === item.toLowerCase(),
            );
            if (column === undefined) {
                notFoundColumns.push(item);
                return '';
            }
            return column.name;
        });

        if (notFoundColumns.length > 0) {
            return Promise.reject(
                new Error(`Columns ${notFoundColumns.join(', ')} not found`),
            );
        }

        const uniqueCount: { [name: string]: number } = {};
        const seenValues: {
            [name: string]: Set<string | number | boolean | null>;
        } = {};
        columns.forEach((column) => {
            uniqueCount[column] = 0;
            seenValues[column] = new Set();
            result[column] = { values: [], counts: {} };
        });
        const columnsInDatasetOrder = this.metadata.columns
            .filter((column) => columns.includes(column.name))
            .map((column) => column.name);

        this.binding.readStream(
            this.filePath,
            bufferLength,
            (rows: ItemDataArray[]) => {
                for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
                    const row = rows[rowIndex];

                    columnsInDatasetOrder.forEach((column, columnIndex) => {
                        const value = row[columnIndex];

                        if (
                            (limit === 0 || uniqueCount[column] < limit) &&
                            !seenValues[column].has(value)
                        ) {
                            seenValues[column].add(value);
                            result[column].values.push(value);
                            uniqueCount[column] += 1;
                        }

                        if (addCount) {
                            const valueId =
                                value === null ? 'null' : String(value);
                            result[column].counts[valueId] =
                                result[column].counts[valueId] > 0
                                    ? result[column].counts[valueId] + 1
                                    : 1;
                        }
                    });

                    const isFinished =
                        limit !== 0 &&
                        columns.every((column) => uniqueCount[column] >= limit);

                    if (isFinished) {
                        return rowIndex + 1;
                    }
                }

                return undefined;
            },
            0,
            columnsInDatasetOrder,
        );

        if (sort) {
            Object.keys(result).forEach((key) => {
                result[key].values.sort();
            });
        }

        return result;
    }
}

export default DatasetReader;
export { DatasetReader };
