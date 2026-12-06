import { DatasetRData } from '../src/index';
import Filter, { BasicFilter } from 'js-array-filter';
import { sampleRDataPath } from './rdataTestData';

test('Get filtered rows of RData dataset with simple "and" filter', async () => {
    const data = new DatasetRData(sampleRDataPath);

    const metadata = await data.getMetadata();

    const filter = new Filter('dataset-json1.1', metadata.columns, {
        conditions: [
            { variable: 'Age', operator: 'gt', value: 13 },
            { variable: 'Sex', operator: 'eq', value: 'M' },
        ],
        connectors: ['and'],
    });
    const rows = await data.getData({
        start: 0,
        length: 5,
        filter,
        filterColumns: ['Name', 'Sex', 'Age'],
    });
    expect(rows).toEqual({
        data: [
            ['Alfred', 'M', 14],
            ['Henry', 'M', 14],
        ],
        lastRow: 4,
        endReached: true,
    });
});

test('Get filtered rows of RData dataset with simple "or" filter', async () => {
    const data = new DatasetRData(sampleRDataPath);
    const metadata = await data.getMetadata();

    const filter = new Filter('dataset-json1.1', metadata.columns, {
        conditions: [
            { variable: 'Age', operator: 'gt', value: 13 },
            { variable: 'Sex', operator: 'eq', value: 'M' },
        ],
        connectors: ['or'],
    });
    const rows = await data.getData({
        start: 0,
        filter,
        filterColumns: ['Name', 'Sex', 'Age'],
    });
    expect(rows).toEqual({
        data: [
            ['Alfred', 'M', 14],
            ['Carol', 'F', 14],
            ['Henry', 'M', 14],
        ],
        lastRow: 4,
        endReached: true,
    });
});

test('Get filtered rows of RData dataset with length limit', async () => {
    const data = new DatasetRData(sampleRDataPath);

    const metadata = await data.getMetadata();

    const filter = new Filter('dataset-json1.1', metadata.columns, {
        conditions: [{ variable: 'Sex', operator: 'eq', value: 'F' }],
        connectors: [],
    });
    const rows = await data.getData({
        start: 0,
        length: 2,
        filter,
        filterColumns: ['Name', 'Sex', 'Age'],
    });
    expect(rows).toEqual({
        data: [
            ['Alice', 'F', 13],
            ['Barbara', 'F', 13],
        ],
        lastRow: 2,
        endReached: false,
    });
});

test('Pass BasicFilter for RData dataset', async () => {
    const data = new DatasetRData(sampleRDataPath);

    const filter = {
        conditions: [
            { variable: 'Age', operator: 'gt', value: 13 },
            { variable: 'Sex', operator: 'eq', value: 'M' },
        ],
        connectors: ['or'],
    } as BasicFilter;
    const rows = await data.getData({
        start: 0,
        filter,
        filterColumns: ['Name', 'Sex', 'Age'],
    });
    expect(rows.data).toEqual([
        ['Alfred', 'M', 14],
        ['Carol', 'F', 14],
        ['Henry', 'M', 14],
    ]);
});

test('Check Last Row is correct for RData dataset', async () => {
    const data = new DatasetRData(sampleRDataPath);

    const filter = {
        conditions: [
            { variable: 'Age', operator: 'gt', value: 13 },
            { variable: 'Sex', operator: 'eq', value: 'M' },
        ],
        connectors: ['or'],
    } as BasicFilter;
    const rows = await data.getData({
        start: 0,
        filter,
        filterColumns: ['Name', 'Sex', 'Age'],
    });
    expect(rows.lastRow).toEqual(4);
    expect(rows.endReached).toEqual(true);
});

test('Last Row is correctly set when length limit is reached for RData dataset', async () => {
    const data = new DatasetRData(sampleRDataPath);

    const filter = {
        conditions: [
            { variable: 'Sex', operator: 'eq', value: 'F' },
        ],
        connectors: [],
    } as BasicFilter;
    const rows = await data.getData({
        start: 0,
        length: 2,
        filter,
        filterColumns: ['Name', 'Sex', 'Age'],
    });
    expect(rows.lastRow).toEqual(2);
    expect(rows.endReached).toEqual(false);
});

test('Chunked filtered reads stop early and preserve last row for RData dataset', async () => {
    const data = new DatasetRData(sampleRDataPath);

    const rows = await data.getData({
        start: 0,
        length: 2,
        chunkSize: 2,
        filter: {
            conditions: [
                { variable: 'Sex', operator: 'eq', value: 'F' },
            ],
            connectors: [],
        } as BasicFilter,
        filterColumns: ['Name', 'Sex', 'Age'],
    });

    expect(rows.data).toEqual([
        ['Alice', 'F', 13],
        ['Barbara', 'F', 13],
    ]);
    expect(rows.lastRow).toEqual(2);
    expect(rows.endReached).toEqual(false);
});

test('countFilteredRecords counts matching records for RData dataset', async () => {
    const data = new DatasetRData(sampleRDataPath);
    const metadata = await data.getMetadata();

    await expect(
        data.countFilteredRecords({
            chunkSize: 2,
            filter: {
                conditions: [{ variable: 'Sex', operator: 'eq', value: 'F' }],
                connectors: [],
            },
        }),
    ).resolves.toEqual({ totalFilteredRecords: 3 });

    await expect(data.countFilteredRecords()).resolves.toEqual({
        totalFilteredRecords: metadata.records,
    });
});
