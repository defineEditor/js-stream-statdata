import fs from 'fs';
import os from 'os';
import path from 'path';
import { BasicFilter } from 'js-array-filter';
import { DatasetSpss, DatasetStata, DatasetXpt } from '../src/index';

const projectRoot = path.resolve(__dirname, '..');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const binding = require('node-gyp-build')(projectRoot);

const sampleDTA = path.join(__dirname, 'data', 'sample.dta');
const sampleSAV = path.join(__dirname, 'data', 'sample.sav');
const sampleZSAV = path.join(__dirname, 'data', 'sample.zsav');
const samplePOR = path.join(__dirname, 'data', 'sample.por');
const sampleXPTv5 = path.join(__dirname, 'data', 'sample_v5.xpt');
const sampleXPTv8 = path.join(__dirname, 'data', 'sample_v8.xpt');

describe('DatasetStata', () => {
    test('reads metadata for sample.dta', async () => {
        const data = new DatasetStata(sampleDTA);

        await expect(data.getMetadata()).resolves.toMatchObject({
            records: 5,
            name: 'sample',
            label: '',
            columns: [
                {
                    itemOID: 'IT.mychar',
                    name: 'mychar',
                    dataType: 'string',
                    displayFormat: '%-1s',
                },
                {
                    itemOID: 'IT.mynum',
                    name: 'mynum',
                    dataType: 'double',
                    displayFormat: '%16.2f',
                },
                {
                    itemOID: 'IT.mydate',
                    name: 'mydate',
                    dataType: 'double',
                    displayFormat: '%td',
                },
                {
                    itemOID: 'IT.dtime',
                    name: 'dtime',
                    dataType: 'double',
                    displayFormat: '%tc',
                },
                {
                    itemOID: 'IT.mylabl',
                    name: 'mylabl',
                    dataType: 'integer',
                    displayFormat: '%16.0f',
                },
                {
                    itemOID: 'IT.myord',
                    name: 'myord',
                    dataType: 'integer',
                    displayFormat: '%16.0f',
                },
                {
                    itemOID: 'IT.mytime',
                    name: 'mytime',
                    dataType: 'double',
                    displayFormat: '%tcHH:MM:SS',
                },
            ],
        });
    });

    test('reads sample.dta rows and chunked subsets', async () => {
        const data = new DatasetStata(sampleDTA);

        await expect(
            data.getData({
                start: 0,
                length: 5,
            }),
        ).resolves.toEqual({
            data: [
                ['a', 1.1, 21310, 1841220610000, 1, 1, 36610000],
                ['b', 1.2, -29093, -2513598590000, 2, 2, 83410000],
                ['c', -1000.3, 0, 0, 1, 3, 0],
                ['d', -1.4, -137696, -11896934400000, 2, 1, 58210000],
                ['e', 1000.3, null, null, 1, 1, null],
            ],
            lastRow: 4,
            endReached: true,
        });

        await expect(
            data.getData({
                start: 1,
                length: 2,
                filterColumns: ['myord', 'mynum'],
            }),
        ).resolves.toEqual({
            data: [
                [2, 1.2],
                [3, -1000.3],
            ],
            lastRow: 2,
            endReached: false,
        });
    });
});

describe('DatasetSpss', () => {
    test('reads metadata for sample.sav', async () => {
        const data = new DatasetSpss(sampleSAV);

        await expect(data.getMetadata()).resolves.toMatchObject({
            records: 5,
            name: 'sample',
            label: '',
            columns: [
                {
                    itemOID: 'IT.mychar',
                    name: 'mychar',
                    dataType: 'string',
                    displayFormat: 'A1',
                },
                {
                    itemOID: 'IT.mynum',
                    name: 'mynum',
                    dataType: 'double',
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.mydate',
                    name: 'mydate',
                    dataType: 'double',
                    displayFormat: 'EDATE10',
                },
                {
                    itemOID: 'IT.dtime',
                    name: 'dtime',
                    dataType: 'double',
                    displayFormat: 'DATETIME20',
                },
                {
                    itemOID: 'IT.mylabl',
                    name: 'mylabl',
                    dataType: 'double',
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.myord',
                    name: 'myord',
                    dataType: 'double',
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.mytime',
                    name: 'mytime',
                    dataType: 'double',
                    displayFormat: 'TIME8',
                },
            ],
        });
    });

    test('reads sample.sav rows and chunked subsets', async () => {
        const data = new DatasetSpss(sampleSAV);

        await expect(
            data.getData({
                start: 0,
                length: 5,
            }),
        ).resolves.toEqual({
            data: [
                ['a', 1.1, 13744944000, 13744980610, 1, 1, 36610],
                ['b', 1.2, 9390124800, 9390161410, 2, 2, 83410],
                ['c', -1000.3, 11903760000, 11903760000, 1, 3, 0],
                ['d', -1.4, 6825600, 6825600, 2, 1, 58210],
                ['e', 1000.3, null, null, 1, 1, null],
            ],
            lastRow: 4,
            endReached: true,
        });

        await expect(
            data.getData({
                start: 1,
                length: 2,
                filterColumns: ['myord', 'mynum'],
            }),
        ).resolves.toEqual({
            data: [
                [2, 1.2],
                [3, -1000.3],
            ],
            lastRow: 2,
            endReached: false,
        });
    });

    test('reads metadata for sample.zsav', async () => {
        const data = new DatasetSpss(sampleZSAV);

        await expect(data.getMetadata()).resolves.toMatchObject({
            records: 5,
            name: 'sample',
            label: '',
            columns: [
                {
                    itemOID: 'IT.mychar',
                    name: 'mychar',
                    dataType: 'string',
                    displayFormat: 'A1',
                },
                {
                    itemOID: 'IT.mynum',
                    name: 'mynum',
                    dataType: 'double',
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.mydate',
                    name: 'mydate',
                    dataType: 'double',
                    displayFormat: 'EDATE10',
                },
                {
                    itemOID: 'IT.dtime',
                    name: 'dtime',
                    dataType: 'double',
                    displayFormat: 'DATETIME20',
                },
                {
                    itemOID: 'IT.mylabl',
                    name: 'mylabl',
                    dataType: 'double',
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.myord',
                    name: 'myord',
                    dataType: 'double',
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.mytime',
                    name: 'mytime',
                    dataType: 'double',
                    displayFormat: 'TIME8',
                },
            ],
        });
    });

    test('reads sample.zsav rows and chunked subsets', async () => {
        const data = new DatasetSpss(sampleZSAV);

        await expect(
            data.getData({
                start: 0,
                length: 5,
            }),
        ).resolves.toEqual({
            data: [
                ['a', 1.1, 13744944000, 13744980610, 1, 1, 36610],
                ['b', 1.2, 9390124800, 9390161410, 2, 2, 83410],
                ['c', -1000.3, 11903760000, 11903760000, 1, 3, 0],
                ['d', -1.4, 6825600, 6825600, 2, 1, 58210],
                ['e', 1000.3, null, null, 1, 1, null],
            ],
            lastRow: 4,
            endReached: true,
        });

        await expect(
            data.getData({
                start: 1,
                length: 2,
                filterColumns: ['myord', 'mynum'],
            }),
        ).resolves.toEqual({
            data: [
                [2, 1.2],
                [3, -1000.3],
            ],
            lastRow: 2,
            endReached: false,
        });
    });

    test('reads metadata for sample.por', async () => {
        const data = new DatasetSpss(samplePOR);

        await expect(data.getMetadata()).resolves.toMatchObject({
            records: 5,
            name: 'sample',
            label: '',
            columns: [
                {
                    itemOID: 'IT.MYCHAR',
                    name: 'MYCHAR',
                    dataType: 'string',
                    displayFormat: 'A1',
                },
                {
                    itemOID: 'IT.MYNUM',
                    name: 'MYNUM',
                    dataType: 'double',
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.MYDATE',
                    name: 'MYDATE',
                    dataType: 'double',
                    displayFormat: 'EDATE10',
                },
                {
                    itemOID: 'IT.DTIME',
                    name: 'DTIME',
                    dataType: 'double',
                    displayFormat: 'DATETIME20',
                },
                {
                    itemOID: 'IT.MYLABL',
                    name: 'MYLABL',
                    dataType: 'double',
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.MYORD',
                    name: 'MYORD',
                    dataType: 'double',
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.MYTIME',
                    name: 'MYTIME',
                    dataType: 'double',
                    displayFormat: 'TIME8',
                },
            ],
        });
    });

    test('reads sample.por rows and chunked subsets', async () => {
        const data = new DatasetSpss(samplePOR);

        await expect(
            data.getData({
                start: 0,
                length: 5,
            }),
        ).resolves.toEqual({
            data: [
                ['a', 1.1, 13744944000, 13744980610, 1, 1, 36610],
                ['b', 1.2, 9390124800, 9390161410, 2, 2, 83410],
                ['c', -1000.3, 11903760000, 11903760000, 1, 3, 0],
                ['d', -1.4, 6825600, 6825600, 2, 1, 58210],
                ['e', 1000.3, null, null, 1, 1, null],
            ],
            lastRow: 4,
            endReached: true,
        });

        await expect(
            data.getData({
                start: 1,
                length: 2,
                filterColumns: ['MYORD', 'MYNUM'],
            }),
        ).resolves.toEqual({
            data: [
                [2, 1.2],
                [3, -1000.3],
            ],
            lastRow: 2,
            endReached: false,
        });
    });

    test.each([
        ['dta', sampleDTA],
        ['sav', sampleSAV],
        ['zsav', sampleZSAV],
        ['por', samplePOR],
    ])(
        'filters and counts %s records with countFiltered',
        async (format, filePath) => {
            const data =
                format === 'dta'
                    ? new DatasetStata(filePath)
                    : new DatasetSpss(filePath);
            const filter: BasicFilter = {
                conditions: [{ variable: 'mylabl', operator: 'eq', value: 1 }],
                connectors: [],
            };

            await expect(
                data.getData({
                    start: 0,
                    length: 2,
                    filter,
                    filterColumns: ['mychar', 'mynum'],
                }),
            ).resolves.toEqual({
                data: [
                    ['a', 1.1],
                    ['c', -1000.3],
                ],
                lastRow: 2,
                endReached: false,
            });

            await expect(
                data.getData({
                    start: 0,
                    length: 2,
                    chunkSize: 1,
                    filter,
                    filterColumns: ['mychar', 'mynum'],
                    countFiltered: true,
                }),
            ).resolves.toEqual({
                data: [
                    ['a', 1.1],
                    ['c', -1000.3],
                ],
                lastRow: 2,
                endReached: false,
                totalFilteredRecords: 3,
            });
        },
    );
});

describe('DatasetXpt', () => {
    test('reads metadata for XPT v5 (sample_v5.xpt)', async () => {
        expect(binding.getXptMetadata(sampleXPTv5)).toMatchObject({
            records: 5,
            name: 'SAMPLE',
            label: 'Sample XPT v5 dataset',
            fileFormat: 'XPT',
            fileFormatVersion: 5,
            sourceSystem: {
                name: 'SAS',
                version: '5',
            },
        });

        const data = new DatasetXpt(sampleXPTv5);
        await expect(data.getMetadata()).resolves.toMatchObject({
            records: 5,
            name: 'SAMPLE',
            label: 'Sample XPT v5 dataset',
            columns: [
                {
                    itemOID: 'IT.MYCHAR',
                    name: 'MYCHAR',
                    label: 'Character value',
                    dataType: 'string',
                    length: 4,
                    displayFormat: '$4',
                },
                {
                    itemOID: 'IT.MYNUM',
                    name: 'MYNUM',
                    label: 'Numeric value',
                    dataType: 'double',
                    length: 8,
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.MYDATE',
                    name: 'MYDATE',
                    label: 'Date value',
                    dataType: 'double',
                    length: 8,
                    displayFormat: 'DATE9',
                },
                {
                    itemOID: 'IT.MYLABL',
                    name: 'MYLABL',
                    label: 'Category value',
                    dataType: 'double',
                    length: 8,
                    displayFormat: 'F8',
                },
            ],
        });
    });

    test('reads metadata for XPT v8 (sample_v8.xpt)', async () => {
        expect(binding.getXptMetadata(sampleXPTv8)).toMatchObject({
            records: 5,
            name: 'SAMPLE_V8_DATASET',
            label: 'Sample XPT v8 dataset',
            fileFormat: 'XPT',
            fileFormatVersion: 8,
            sourceSystem: {
                name: 'SAS',
                version: '8',
            },
        });

        const data = new DatasetXpt(sampleXPTv8);
        await expect(data.getMetadata()).resolves.toMatchObject({
            records: 5,
            name: 'SAMPLE_V8_DATASET',
            label: 'Sample XPT v8 dataset',
            columns: [
                {
                    itemOID: 'IT.LONG_CHAR_VAR',
                    name: 'LONG_CHAR_VAR',
                    label: 'Long character variable label exceeding forty characters in v8',
                    dataType: 'string',
                    length: 8,
                    displayFormat: '$8',
                },
                {
                    itemOID: 'IT.LONG_NUMERIC_VAR',
                    name: 'LONG_NUMERIC_VAR',
                    label: 'Long numeric value',
                    dataType: 'double',
                    length: 8,
                    displayFormat: 'F8.2',
                },
                {
                    itemOID: 'IT.STUDY_DATE_VAR',
                    name: 'STUDY_DATE_VAR',
                    label: 'Study date value',
                    dataType: 'double',
                    length: 8,
                    displayFormat: 'DATE9',
                },
                {
                    itemOID: 'IT.CATEGORY_LABEL_VAR',
                    name: 'CATEGORY_LABEL_VAR',
                    label: 'Category label',
                    dataType: 'double',
                    length: 8,
                    displayFormat: 'F8',
                },
            ],
        });
    });

    test.each([
        [
            'v5',
            sampleXPTv5,
            'MYCHAR',
            'MYNUM',
            'MYDATE',
            'MYLABL',
        ],
        [
            'v8',
            sampleXPTv8,
            'LONG_CHAR_VAR',
            'LONG_NUMERIC_VAR',
            'STUDY_DATE_VAR',
            'CATEGORY_LABEL_VAR',
        ],
    ])(
        'reads rows, filters, streams, and gets unique values for XPT %s',
        async (_version, filePath, charCol, numCol, dateCol, labelCol) => {
            const data = new DatasetXpt(filePath);

            await expect(
                data.getData({
                    start: 0,
                    length: 5,
                }),
            ).resolves.toEqual({
                data: [
                    ['a', 1.1, 21310, 1],
                    ['b', 1.2, 21311, 2],
                    ['c', -1000.3, 21312, 1],
                    ['d', -1.4, 21313, 2],
                    ['e', 1000.3, null, 1],
                ],
                lastRow: 4,
                endReached: true,
            });

            await expect(
                data.getData({
                    start: 1,
                    length: 2,
                    type: 'object',
                    filterColumns: [numCol, charCol, dateCol],
                }),
            ).resolves.toEqual({
                data: [
                    { [numCol]: 1.2, [charCol]: 'b', [dateCol]: 21311 },
                    { [numCol]: -1000.3, [charCol]: 'c', [dateCol]: 21312 },
                ],
                lastRow: 2,
                endReached: false,
            });

            const filter: BasicFilter = {
                conditions: [{ variable: labelCol, operator: 'eq', value: 1 }],
                connectors: [],
            };

            await expect(
                data.getData({
                    start: 0,
                    length: 2,
                    chunkSize: 1,
                    filter,
                    filterColumns: [charCol, numCol],
                    countFiltered: true,
                }),
            ).resolves.toEqual({
                data: [
                    ['a', 1.1],
                    ['c', -1000.3],
                ],
                lastRow: 2,
                endReached: false,
                totalFilteredRecords: 3,
            });

            await expect(
                data.countFilteredRecords({ filter, chunkSize: 2 }),
            ).resolves.toEqual({
                totalFilteredRecords: 3,
            });

            const streamedRows = [];
            for await (const row of data.readRecords({ bufferLength: 2 })) {
                streamedRows.push(row);
            }
            expect(streamedRows).toEqual([
                ['a', 1.1, 21310, 1],
                ['b', 1.2, 21311, 2],
                ['c', -1000.3, 21312, 1],
                ['d', -1.4, 21313, 2],
                ['e', 1000.3, null, 1],
            ]);

            await expect(
                data.getUniqueValues({
                    columns: [labelCol],
                    sort: true,
                    addCount: true,
                }),
            ).resolves.toEqual({
                [labelCol]: {
                    values: [1, 2],
                    counts: {
                        '1': 3,
                        '2': 2,
                    },
                },
            });
        },
    );

    test('counts XPT records accurately with trailing 80-byte space padding and 0-row files', async () => {
        const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xpt-count-'));
        try {
            // sample_v5.xpt has row_length=28, 5 rows (140 bytes) + 20 space padding = 160 bytes.
            // Replacing the 5th row (28 bytes) with spaces leaves 4 rows (112 bytes) + 48 space padding.
            // Naive floor(160 / 28) would return 5, while the true record count is 4.
            const v5Buf = Buffer.from(fs.readFileSync(sampleXPTv5));
            const v5DataStart = v5Buf.length - 160;
            v5Buf.fill(0x20, v5DataStart + 4 * 28, v5Buf.length);
            const paddedV5Path = path.join(tempDir, 'padded_v5.xpt');
            fs.writeFileSync(paddedV5Path, v5Buf);

            const paddedV5 = new DatasetXpt(paddedV5Path);
            await expect(paddedV5.getMetadata()).resolves.toMatchObject({
                records: 4,
            });
            await expect(
                paddedV5.getData({ start: 0, length: -1 }),
            ).resolves.toMatchObject({
                lastRow: 3,
                endReached: true,
            });

            // sample_v8.xpt has row_length=32, 5 rows = 160 bytes.
            // Truncating the observation bytes produces a valid 0-row XPT v8 file.
            const v8Buf = Buffer.from(fs.readFileSync(sampleXPTv8));
            const emptyV8Path = path.join(tempDir, 'empty_v8.xpt');
            fs.writeFileSync(
                emptyV8Path,
                v8Buf.subarray(0, v8Buf.length - 160),
            );

            const emptyV8 = new DatasetXpt(emptyV8Path);
            await expect(emptyV8.getMetadata()).resolves.toMatchObject({
                records: 0,
            });
        } finally {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }
    });
});