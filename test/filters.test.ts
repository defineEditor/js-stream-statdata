import DatasetSas7BDat from '../src/index';
import Filter, { BasicFilter } from 'js-array-filter';
import path from 'path';

test('Get filtered rows of dataset with simple "and" filter', async () => {
    const filePath = path.join(__dirname, '/data/sample.sas7bdat');

    const data = new DatasetSas7BDat(filePath);

    const metadata = await data.getMetadata();

    const filter = new Filter('dataset-json1.1', metadata.columns, {
        conditions: [
            { variable: 'AGE', operator: 'gt', value: 13 },
            { variable: 'SEX', operator: 'eq', value: 'M' },
        ],
        connectors: ['and'],
    });
    const rows = await data.getData({
        start: 0,
        length: 5,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });
    expect(rows.data.length).toBeLessThanOrEqual(5);
    expect(rows.data).toMatchSnapshot();
});

test('Get filtered rows of dataset with simple "or" filter', async () => {
    const filePath = path.join(__dirname, '/data/sample.sas7bdat');

    const data = new DatasetSas7BDat(filePath);
    const metadata = await data.getMetadata();

    const filter = new Filter('dataset-json1.1', metadata.columns, {
        conditions: [
            { variable: 'AGE', operator: 'gt', value: 12 },
            { variable: 'SEX', operator: 'eq', value: 'M' },
        ],
        connectors: ['or'],
    });
    const rows = await data.getData({
        start: 0,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });
    expect(rows.data.length).toEqual(16);
});

test('Get filtered rows of dataset with length limit', async () => {
    const filePath = path.join(__dirname, '/data/sample.sas7bdat');

    const data = new DatasetSas7BDat(filePath);

    const metadata = await data.getMetadata();

    const filter = new Filter('dataset-json1.1', metadata.columns, {
        conditions: [{ variable: 'SEX', operator: 'eq', value: 'M' }],
        connectors: [],
    });
    const rows = await data.getData({
        start: 0,
        length: 5,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });
    expect(rows.data.length).toBeLessThanOrEqual(5);
    expect(rows.data).toMatchSnapshot();
});

test('Pass BasicFilter', async () => {
    const filePath = path.join(__dirname, '/data/sample.sas7bdat');

    const data = new DatasetSas7BDat(filePath);

    const filter = {
        conditions: [
            { variable: 'AGE', operator: 'gt', value: 12 },
            { variable: 'SEX', operator: 'eq', value: 'M' },
        ],
        connectors: ['or'],
    } as BasicFilter;
    const rows = await data.getData({
        start: 0,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });
    expect(rows.data.length).toEqual(16);
});

test('Check Last Row is correct', async () => {
    const filePath = path.join(__dirname, '/data/sample.sas7bdat');

    const data = new DatasetSas7BDat(filePath);

    const filter = {
        conditions: [
            { variable: 'AGE', operator: 'gt', value: 12 },
            { variable: 'SEX', operator: 'eq', value: 'M' },
        ],
        connectors: ['or'],
    } as BasicFilter;
    const rows = await data.getData({
        start: 0,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });
    expect(rows.lastRow).toEqual(18);
    expect(rows.endReached).toEqual(true);
});

test('Last Row is correctly set when length limit is reached', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');

    const data = new DatasetSas7BDat(filePath);

    const filter = {
        conditions: [
            { variable: 'SEX', operator: 'eq', value: 'F' },
        ],
        connectors: [],
    } as BasicFilter;
    const rows = await data.getData({
        start: 0,
        length: 8,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });
    expect(rows.lastRow).toEqual(12);
    expect(rows.endReached).toEqual(false);
});

test('Chunked filtered reads stop early and preserve last row', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');

    const data = new DatasetSas7BDat(filePath);

    const rows = await data.getData({
        start: 0,
        length: 8,
        chunkSize: 2,
        filter: {
            conditions: [
                { variable: 'SEX', operator: 'eq', value: 'F' },
            ],
            connectors: [],
        } as BasicFilter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });

    expect(rows.data.length).toEqual(8);
    expect(rows.lastRow).toEqual(12);
    expect(rows.endReached).toEqual(false);
    expect(rows.totalFilteredRecords).toBeUndefined();
});

test('countFiltered returns totalFilteredRecords across entire dataset when length limit is reached', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const filter = {
        conditions: [{ variable: 'SEX', operator: 'eq', value: 'F' }],
        connectors: [],
    } as BasicFilter;

    const allFiltered = await data.getData({
        start: 0,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });

    const page = await data.getData({
        start: 0,
        length: 8,
        chunkSize: 2,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
        countFiltered: true,
    });

    expect(page.data).toEqual(allFiltered.data.slice(0, 8));
    expect(page.lastRow).toEqual(12);
    expect(page.endReached).toEqual(false);
    expect(page.totalFilteredRecords).toEqual(allFiltered.data.length);
    expect(allFiltered.data.length).toBeGreaterThan(8);
});

test('countFiltered counts entire dataset even when start > 0', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const filter = {
        conditions: [{ variable: 'SEX', operator: 'eq', value: 'F' }],
        connectors: [],
    } as BasicFilter;

    const allFiltered = await data.getData({
        start: 0,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });

    const tailFromStart = await data.getData({
        start: 10,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });

    const uncountedPageFromStart = await data.getData({
        start: 10,
        length: 2,
        chunkSize: 2,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });

    const pagedFromStart = await data.getData({
        start: 10,
        length: 2,
        chunkSize: 2,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
        countFiltered: true,
    });

    expect(pagedFromStart.data).toEqual(tailFromStart.data.slice(0, 2));
    expect(pagedFromStart.lastRow).toEqual(uncountedPageFromStart.lastRow);
    expect(pagedFromStart.totalFilteredRecords).toEqual(
        allFiltered.data.length,
    );
    expect(pagedFromStart.totalFilteredRecords).toBeGreaterThan(
        tailFromStart.data.length,
    );
    expect(pagedFromStart.endReached).toEqual(false);
});

test('countFiltered handles trailing page with fewer matches than length', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const metadata = await data.getMetadata();
    const filter = {
        conditions: [{ variable: 'SEX', operator: 'eq', value: 'F' }],
        connectors: [],
    } as BasicFilter;

    const allFiltered = await data.getData({
        start: 0,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });

    const page = await data.getData({
        start: 13,
        length: 8,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
        countFiltered: true,
    });

    const uncountedPage = await data.getData({
        start: 13,
        length: 8,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
    });

    expect(page.data).toEqual(uncountedPage.data);
    expect(page.lastRow).toEqual(metadata.records - 1);
    expect(page.endReached).toEqual(true);
    expect(page.totalFilteredRecords).toEqual(allFiltered.data.length);
});

test('countFiltered returns 0 when no records match', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const metadata = await data.getMetadata();

    const page = await data.getData({
        start: 0,
        length: 5,
        filter: {
            conditions: [{ variable: 'SEX', operator: 'eq', value: 'X' }],
            connectors: [],
        } as BasicFilter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
        countFiltered: true,
    });

    expect(page.data).toEqual([]);
    expect(page.lastRow).toEqual(metadata.records - 1);
    expect(page.endReached).toEqual(true);
    expect(page.totalFilteredRecords).toEqual(0);
});

test('countFiltered returns metadata.records when no filter is provided', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const metadata = await data.getMetadata();

    const page = await data.getData({
        start: 0,
        length: 5,
        filterColumns: ['NAME', 'SEX', 'AGE'],
        countFiltered: true,
    });

    expect(page.data.length).toEqual(5);
    expect(page.totalFilteredRecords).toEqual(metadata.records);
});

test('countFiltered handles length -1, start at metadata.records, and chunkSize 1', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const metadata = await data.getMetadata();
    const filter = {
        conditions: [{ variable: 'SEX', operator: 'eq', value: 'F' }],
        connectors: [],
    } as BasicFilter;

    const full = await data.getData({
        start: 0,
        chunkSize: 1,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
        countFiltered: true,
    });

    expect(full.lastRow).toEqual(metadata.records - 1);
    expect(full.endReached).toEqual(true);
    expect(full.totalFilteredRecords).toEqual(full.data.length);

    const atEnd = await data.getData({
        start: metadata.records,
        length: 5,
        filter,
        filterColumns: ['NAME', 'SEX', 'AGE'],
        countFiltered: true,
    });

    expect(atEnd.data).toEqual([]);
    expect(atEnd.lastRow).toEqual(metadata.records - 1);
    expect(atEnd.endReached).toEqual(true);
    expect(atEnd.totalFilteredRecords).toEqual(full.totalFilteredRecords);
});

test('countFilteredRecords counts matching records with BasicFilter, Filter instance, and small chunkSize', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const metadata = await data.getMetadata();

    const basicFilter: BasicFilter = {
        conditions: [{ variable: 'SEX', operator: 'eq', value: 'F' }],
        connectors: [],
    };
    const filterInstance = new Filter(
        'dataset-json1.1',
        metadata.columns,
        basicFilter,
    );

    const expected = await data.getData({
        start: 0,
        length: 2,
        filter: basicFilter,
        filterColumns: ['NAME'],
        countFiltered: true,
    });

    await expect(
        data.countFilteredRecords({ filter: basicFilter }),
    ).resolves.toEqual({
        totalFilteredRecords: expected.totalFilteredRecords,
    });

    await expect(
        data.countFilteredRecords({ filter: filterInstance, chunkSize: 2 }),
    ).resolves.toEqual({
        totalFilteredRecords: expected.totalFilteredRecords,
    });
});

test('countFilteredRecords returns 0 when no records match and metadata.records when filter is omitted', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const metadata = await data.getMetadata();

    await expect(
        data.countFilteredRecords({
            filter: {
                conditions: [{ variable: 'SEX', operator: 'eq', value: 'X' }],
                connectors: [],
            },
        }),
    ).resolves.toEqual({ totalFilteredRecords: 0 });

    await expect(data.countFilteredRecords({})).resolves.toEqual({
        totalFilteredRecords: metadata.records,
    });

    await expect(data.countFilteredRecords()).resolves.toEqual({
        totalFilteredRecords: metadata.records,
    });
});

test('countFilteredRecords rejects invalid chunkSize', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);

    await expect(
        data.countFilteredRecords({ chunkSize: 0 }),
    ).rejects.toThrow('Invalid start/length parameter values');
});
