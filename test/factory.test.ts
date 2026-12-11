import fs from 'fs';
import os from 'os';
import path from 'path';
const projectRoot = path.resolve(__dirname, '..');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const binding = require('node-gyp-build')(projectRoot);
import {
    createDatasetReader,
    DatasetReader,
    DatasetReadStat,
    DatasetSas7BDat,
    DatasetXpt,
    DatasetStata,
    DatasetSpss,
    DatasetRData,
} from '../src/index';
import { sampleRDataPath, sampleRdsPath, sampleRows } from './rdataTestData';

test('Factory returns SAS reader for sas7bdat files', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');

    const data = createDatasetReader(filePath);

    expect(data).toBeInstanceOf(DatasetSas7BDat);
    await expect(data.getMetadata()).resolves.toMatchObject({
        records: 19,
    });
});

test('Native binding exposes separate format readers', () => {
    expect(typeof binding.readXpt).toEqual('function');
    expect(typeof binding.readXptAsync).toEqual('function');
    expect(typeof binding.readXptStream).toEqual('function');
    expect(typeof binding.getXptMetadata).toEqual('function');

    expect(typeof binding.readDta).toEqual('function');
    expect(typeof binding.readDtaAsync).toEqual('function');
    expect(typeof binding.readDtaStream).toEqual('function');
    expect(typeof binding.getDtaMetadata).toEqual('function');

    expect(typeof binding.readSav).toEqual('function');
    expect(typeof binding.readSavAsync).toEqual('function');
    expect(typeof binding.readSavStream).toEqual('function');
    expect(typeof binding.getSavMetadata).toEqual('function');

    expect(typeof binding.readZsav).toEqual('function');
    expect(typeof binding.readZsavAsync).toEqual('function');
    expect(typeof binding.readZsavStream).toEqual('function');
    expect(typeof binding.getZsavMetadata).toEqual('function');

    expect(typeof binding.readPor).toEqual('function');
    expect(typeof binding.readPorAsync).toEqual('function');
    expect(typeof binding.readPorStream).toEqual('function');
    expect(typeof binding.getPorMetadata).toEqual('function');

    expect(typeof binding.readRData).toEqual('function');
    expect(typeof binding.readRDataAsync).toEqual('function');
    expect(typeof binding.readRDataStream).toEqual('function');
    expect(typeof binding.getRDataMetadata).toEqual('function');

    expect(typeof binding.readRds).toEqual('function');
    expect(typeof binding.readRdsAsync).toEqual('function');
    expect(typeof binding.readRdsStream).toEqual('function');
    expect(typeof binding.getRdsMetadata).toEqual('function');
});

test('Generic ReadStat reader can read sas7bdat files', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const genericReader = new DatasetReadStat(filePath);
    const sasReader = new DatasetSas7BDat(filePath);

    await expect(
        genericReader.getData({
            start: 0,
            length: 2,
            filterColumns: ['NAME', 'SEX'],
        }),
    ).resolves.toEqual(
        await sasReader.getData({
            start: 0,
            length: 2,
            filterColumns: ['NAME', 'SEX'],
        }),
    );
});

test('Generic ReadStat reader can read DTA files', async () => {
    const filePath = path.join(__dirname, 'data', 'sample.dta');
    const genericReader = new DatasetReadStat(filePath);
    const dtaReader = new DatasetStata(filePath);

    const genericMetadata = await genericReader.getMetadata();
    const dtaMetadata = await dtaReader.getMetadata();

    const genericData = await genericReader.getData({
        start: 0,
    });
    const dtaData = await dtaReader.getData({
        start: 0,
    });

    expect(genericMetadata).toEqual(dtaMetadata);
    expect(genericData).toEqual(dtaData);
});

test('Factory returns XPT reader for xpt files (v5 and v8)', async () => {
    const v5Path = path.join(__dirname, 'data', 'sample_v5.xpt');
    const v8Path = path.join(__dirname, 'data', 'sample_v8.xpt');

    const v5Reader = createDatasetReader(v5Path);
    const v8Reader = createDatasetReader(v8Path);

    expect(v5Reader).toBeInstanceOf(DatasetXpt);
    expect(v8Reader).toBeInstanceOf(DatasetXpt);

    await expect(v5Reader.getMetadata()).resolves.toMatchObject({
        records: 5,
        name: 'SAMPLE',
    });
    await expect(v8Reader.getMetadata()).resolves.toMatchObject({
        records: 5,
        name: 'SAMPLE_V8_DATASET',
    });
});

test('Generic ReadStat and DatasetReader work with XPT files', async () => {
    const v5Path = path.join(__dirname, 'data', 'sample_v5.xpt');
    const v8Path = path.join(__dirname, 'data', 'sample_v8.xpt');

    for (const filePath of [v5Path, v8Path]) {
        const readStatReader = new DatasetReadStat(filePath);
        const genericReader = new DatasetReader(filePath);
        const xptReader = new DatasetXpt(filePath);

        await expect(readStatReader.getMetadata()).resolves.toEqual(
            await xptReader.getMetadata(),
        );
        await expect(genericReader.getMetadata()).resolves.toEqual(
            await xptReader.getMetadata(),
        );
        await expect(readStatReader.getData({ start: 0 })).resolves.toEqual(
            await xptReader.getData({ start: 0 }),
        );
        await expect(genericReader.getData({ start: 0 })).resolves.toEqual(
            await xptReader.getData({ start: 0 }),
        );
    }
});

test('Factory returns Stata reader for dta files', () => {
    const data = createDatasetReader('/tmp/example.dta');

    expect(data).toBeInstanceOf(DatasetStata);
});

test('Factory returns SPSS reader for sav files', () => {
    const data = createDatasetReader('/tmp/example.sav');

    expect(data).toBeInstanceOf(DatasetSpss);
});

test('Factory returns SPSS reader for zsav files', () => {
    const data = createDatasetReader('/tmp/example.zsav');

    expect(data).toBeInstanceOf(DatasetSpss);
});

test('Factory returns SPSS reader for por files', () => {
    const data = createDatasetReader('/tmp/example.por');

    expect(data).toBeInstanceOf(DatasetSpss);
});

test('Factory returns DatasetRData for .RData files', async () => {
    const data = createDatasetReader(sampleRDataPath);

    expect(data).toBeInstanceOf(DatasetRData);
    await expect(data.getMetadata()).resolves.toMatchObject({
        records: 5,
        name: 'sample_dataset',
    });
});

test('Factory returns DatasetRData for .rds files', async () => {
    const data = createDatasetReader(sampleRdsPath);

    expect(data).toBeInstanceOf(DatasetRData);
    await expect(data.getMetadata()).resolves.toMatchObject({
        records: 5,
        name: 'sample',
    });
});

test('Generic DatasetReader works across ReadStat and RData files', async () => {
    const sasPath = path.join(__dirname, 'data', 'sample.sas7bdat');
    const genericSas = new DatasetReader(sasPath);
    const explicitSas = new DatasetSas7BDat(sasPath);

    await expect(genericSas.getMetadata()).resolves.toEqual(
        await explicitSas.getMetadata(),
    );

    const genericRData = new DatasetReader(sampleRDataPath);
    const explicitRData = new DatasetRData(sampleRDataPath);

    await expect(genericRData.getMetadata()).resolves.toEqual(
        await explicitRData.getMetadata(),
    );

    await expect(
        genericRData.getData({
            start: 0,
            length: 5,
        }),
    ).resolves.toEqual({
        data: sampleRows,
        lastRow: 4,
        endReached: true,
    });
});

test('getFormat distinguishes XPT (v5/v8) and DTA versions and returns binding formats for other readers', () => {
    const v5Path = path.join(__dirname, 'data', 'sample_v5.xpt');
    const v8Path = path.join(__dirname, 'data', 'sample_v8.xpt');
    const dtaPath = path.join(__dirname, 'data', 'sample.dta');

    expect(new DatasetXpt(v5Path).getFormat()).toEqual('xpt-v5');
    expect(new DatasetReadStat(v5Path).getFormat()).toEqual('xpt-v5');
    expect(new DatasetReader(v5Path).getFormat()).toEqual('xpt-v5');
    expect(createDatasetReader(v5Path).getFormat()).toEqual('xpt-v5');

    expect(new DatasetXpt(v8Path).getFormat()).toEqual('xpt-v8');
    expect(new DatasetReadStat(v8Path).getFormat()).toEqual('xpt-v8');
    expect(new DatasetReader(v8Path).getFormat()).toEqual('xpt-v8');
    expect(createDatasetReader(v8Path).getFormat()).toEqual('xpt-v8');

    expect(new DatasetStata(dtaPath).getFormat()).toEqual('dta-117');
    expect(new DatasetReadStat(dtaPath).getFormat()).toEqual('dta-117');
    expect(new DatasetReader(dtaPath).getFormat()).toEqual('dta-117');
    expect(createDatasetReader(dtaPath).getFormat()).toEqual('dta-117');

    const tempDta104 = path.join(os.tmpdir(), `sample-104-${Date.now()}.dta`);
    fs.writeFileSync(
        tempDta104,
        Buffer.from([104, 1, 1, 0, 0, 0, 0, 0, 0, 0]),
    );
    try {
        expect(new DatasetStata(tempDta104).getFormat()).toEqual('dta-104');
    } finally {
        fs.unlinkSync(tempDta104);
    }

    const tempDta110 = path.join(os.tmpdir(), `sample-110-${Date.now()}.dta`);
    fs.writeFileSync(
        tempDta110,
        Buffer.from([110, 2, 1, 0, 0, 0, 0, 0, 0, 0]),
    );
    try {
        expect(new DatasetStata(tempDta110).getFormat()).toEqual('dta-110');
    } finally {
        fs.unlinkSync(tempDta110);
    }

    const tempDta118 = path.join(os.tmpdir(), `sample-118-${Date.now()}.dta`);
    fs.writeFileSync(
        tempDta118,
        '<stata_dta><header><release>118</release><byteorder>LSF</byteorder>',
        'ascii',
    );
    try {
        expect(new DatasetStata(tempDta118).getFormat()).toEqual('dta-118');
    } finally {
        fs.unlinkSync(tempDta118);
    }

    const tempInvalidDta = path.join(
        os.tmpdir(),
        `invalid-header-${Date.now()}.dta`,
    );
    fs.writeFileSync(tempInvalidDta, 'NOT A VALID DTA HEADER', 'ascii');
    try {
        expect(new DatasetStata(tempInvalidDta).getFormat()).toEqual('dta');
    } finally {
        fs.unlinkSync(tempInvalidDta);
    }

    expect(new DatasetXpt('/tmp/nonexistent-example.xpt').getFormat()).toEqual(
        'xpt',
    );

    const tempInvalidXpt = path.join(
        os.tmpdir(),
        `invalid-header-${Date.now()}.xpt`,
    );
    fs.writeFileSync(tempInvalidXpt, 'NOT A VALID XPT HEADER', 'ascii');
    try {
        expect(new DatasetXpt(tempInvalidXpt).getFormat()).toEqual('xpt');
    } finally {
        fs.unlinkSync(tempInvalidXpt);
    }

    expect(
        createDatasetReader(
            path.join(__dirname, 'data', 'sample.sas7bdat'),
        ).getFormat(),
    ).toEqual('sas7bdat');
    expect(createDatasetReader('/tmp/example.dta').getFormat()).toEqual('dta');
    expect(createDatasetReader('/tmp/example.sav').getFormat()).toEqual('sav');
    expect(createDatasetReader('/tmp/example.zsav').getFormat()).toEqual(
        'zsav',
    );
    expect(createDatasetReader('/tmp/example.por').getFormat()).toEqual('por');
    expect(createDatasetReader(sampleRDataPath).getFormat()).toEqual('rdata');
    expect(createDatasetReader(sampleRdsPath).getFormat()).toEqual('rds');
});
