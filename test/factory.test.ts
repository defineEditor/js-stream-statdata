import path from 'path';
const projectRoot = path.resolve(__dirname, '..');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const binding = require('node-gyp-build')(projectRoot);
import {
    createDatasetReader,
    DatasetReader,
    DatasetReadStat,
    DatasetSas7BDat,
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
