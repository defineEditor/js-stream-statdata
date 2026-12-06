import DatasetSas7BDat, { DatasetStata } from '../src/index';
import path from 'path';

test('Get unique values of variables', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const values = await data.getUniqueValues({
        columns: ['NAME', 'AGE', 'WEIGHT'],
        limit: 20,
    });
    expect(values).toMatchSnapshot();
});

test('Get unique values of variables and do not sort the result', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const values = await data.getUniqueValues({
        columns: ['NAME', 'HEIGHT', 'WEIGHT'],
        limit: 20,
        bufferLength: 10,
        sort: false,
    });
    expect(values).toMatchSnapshot();
});

test('Get unique values with counts', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const values = await data.getUniqueValues({
        columns: ['NAME', 'AGE', 'WEIGHT'],
        limit: 10,
        addCount: true,
        sort: false,
    });
    expect(values).toMatchSnapshot();
});

test('Get projected object rows without filter', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const rows = await data.getData({
        start: 0,
        length: 3,
        type: 'object',
        filterColumns: ['WEIGHT', 'NAME'],
    });

    expect(rows).toEqual({
        data: [
            { Weight: 112.5, Name: 'Alfred' },
            { Weight: 84, Name: 'Alice' },
            { Weight: 98, Name: 'Barbara' },
        ],
        lastRow: 2,
        endReached: false,
    });
});

test('Get projected array rows without filter preserves requested order', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const rows = await data.getData({
        start: 1,
        length: 2,
        type: 'array',
        filterColumns: ['WEIGHT', 'NAME', 'SEX'],
    });

    expect(rows).toEqual({
        data: [
            [84, 'Alice', 'F'],
            [98, 'Barbara', 'F'],
        ],
        lastRow: 2,
        endReached: false,
    });
});

test('Read projected object records across multiple buffers', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const data = new DatasetSas7BDat(filePath);
    const rows = [];

    for await (const row of data.readRecords({
        start: 1,
        bufferLength: 2,
        type: 'object',
        filterColumns: ['WEIGHT', 'NAME'],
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

test('Get unlimited unique values with counts including nulls across chunks', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.dta');
    const data = new DatasetStata(filePath);
    const values = await data.getUniqueValues({
        columns: ['mylabl', 'mydate'],
        limit: 0,
        bufferLength: 2,
        addCount: true,
        sort: false,
    });

    expect(values).toEqual({
        mylabl: {
            values: [1, 2],
            counts: {
                '1': 3,
                '2': 2,
            },
        },
        mydate: {
            values: [21310, -29093, 0, -137696, null],
            counts: {
                '21310': 1,
                '-29093': 1,
                '0': 1,
                '-137696': 1,
                null: 1,
            },
        },
    });
});

test('Convert unprojected and reordered projected rows to objects', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.dta');
    const data = new DatasetStata(filePath);

    const unprojected = await data.getData({
        start: 0,
        length: 2,
        type: 'object',
    });
    expect(unprojected).toEqual({
        data: [
            {
                mychar: 'a',
                mynum: 1.1,
                mydate: 21310,
                dtime: 1841220610000,
                mylabl: 1,
                myord: 1,
                mytime: 36610000,
            },
            {
                mychar: 'b',
                mynum: 1.2,
                mydate: -29093,
                dtime: -2513598590000,
                mylabl: 2,
                myord: 2,
                mytime: 83410000,
            },
        ],
        lastRow: 1,
        endReached: false,
    });

    const reordered = await data.getData({
        start: 1,
        length: 2,
        type: 'object',
        filterColumns: ['myord', 'mychar'],
    });
    expect(reordered).toEqual({
        data: [
            { myord: 2, mychar: 'b' },
            { myord: 3, mychar: 'c' },
        ],
        lastRow: 2,
        endReached: false,
    });
});
