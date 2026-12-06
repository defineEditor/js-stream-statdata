import { DatasetRData } from '../src/index';
import {
    sampleProjectedObjects,
    sampleProjectedRows,
    sampleRDataPath,
} from './rdataTestData';

test('Get unique values of RData variables', async () => {
    const data = new DatasetRData(sampleRDataPath);
    const values = await data.getUniqueValues({
        columns: ['Name', 'Age', 'Sex'],
        limit: 20,
    });

    expect(values).toEqual({
        Name: {
            values: ['Alfred', 'Alice', 'Barbara', 'Carol', 'Henry'],
            counts: {},
        },
        Age: {
            values: [13, 14],
            counts: {},
        },
        Sex: {
            values: ['F', 'M'],
            counts: {},
        },
    });
});

test('Get unique values of RData variables without sorting', async () => {
    const data = new DatasetRData(sampleRDataPath);
    const values = await data.getUniqueValues({
        columns: ['Weight', 'Name'],
        limit: 20,
        bufferLength: 2,
        sort: false,
    });

    expect(values).toEqual({
        Weight: {
            values: [112.5, 84, 98, 102.5, null],
            counts: {},
        },
        Name: {
            values: ['Alfred', 'Alice', 'Barbara', 'Carol', 'Henry'],
            counts: {},
        },
    });
});

test('Get unique values with counts for RData dataset', async () => {
    const data = new DatasetRData(sampleRDataPath);
    const values = await data.getUniqueValues({
        columns: ['Sex', 'Age'],
        limit: 10,
        addCount: true,
        sort: false,
    });

    expect(values).toEqual({
        Sex: {
            values: ['M', 'F'],
            counts: { M: 2, F: 3 },
        },
        Age: {
            values: [14, 13],
            counts: { '13': 2, '14': 3 },
        },
    });
});

test('Get projected object rows without filter for RData dataset', async () => {
    const data = new DatasetRData(sampleRDataPath);
    const rows = await data.getData({
        start: 0,
        length: 3,
        type: 'object',
        filterColumns: ['Weight', 'Name'],
    });

    expect(rows).toEqual({
        data: sampleProjectedObjects,
        lastRow: 2,
        endReached: false,
    });
});

test('Get projected array rows without filter preserves requested order for RData dataset', async () => {
    const data = new DatasetRData(sampleRDataPath);
    const rows = await data.getData({
        start: 1,
        length: 2,
        type: 'array',
        filterColumns: ['Weight', 'Name', 'Sex'],
    });

    expect(rows).toEqual({
        data: sampleProjectedRows,
        lastRow: 2,
        endReached: false,
    });
});

test('Read projected object records across multiple buffers for RData dataset', async () => {
    const data = new DatasetRData(sampleRDataPath);
    const rows = [];

    for await (const row of data.readRecords({
        start: 1,
        bufferLength: 2,
        type: 'object',
        filterColumns: ['Weight', 'Name'],
    })) {
        rows.push(row);
        if (rows.length === 3) {
            break;
        }
    }

    expect(rows).toEqual([
        { Weight: 84, Name: 'Alice' },
        { Weight: 98, Name: 'Barbara' },
        { Weight: 102.5, Name: 'Carol' },
    ]);
});
