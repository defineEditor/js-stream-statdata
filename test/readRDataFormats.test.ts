import { DatasetRData } from '../src/index';
import { sampleRDataPath, sampleRdsPath, sampleRows } from './rdataTestData';

describe('DatasetRData format support', () => {
    test('reads metadata for sample.RData', async () => {
        const data = new DatasetRData(sampleRDataPath);

        await expect(data.getMetadata()).resolves.toMatchObject({
            records: 5,
            name: 'sample_dataset',
            columns: [
                { name: 'Name', dataType: 'string' },
                { name: 'Sex', dataType: 'string' },
                { name: 'Age', dataType: 'integer' },
                { name: 'Weight', dataType: 'double' },
                { name: 'Enrolled', dataType: 'boolean' },
                { name: 'VisitDate', dataType: 'date' },
            ],
        });
    });

    test('reads sample.RData rows and chunked subsets', async () => {
        const data = new DatasetRData(sampleRDataPath);

        await expect(
            data.getData({
                start: 0,
                length: 5,
            }),
        ).resolves.toEqual({
            data: sampleRows,
            lastRow: 4,
            endReached: true,
        });

        await expect(
            data.getData({
                start: 1,
                length: 2,
                filterColumns: ['Enrolled', 'Name'],
            }),
        ).resolves.toEqual({
            data: [
                [false, 'Alice'],
                [true, 'Barbara'],
            ],
            lastRow: 2,
            endReached: false,
        });
    });

    test('reads metadata for sample.rds', async () => {
        const data = new DatasetRData(sampleRdsPath);

        await expect(data.getMetadata()).resolves.toMatchObject({
            records: 5,
            name: 'sample',
            columns: [
                { name: 'Name', dataType: 'string' },
                { name: 'Sex', dataType: 'string' },
                { name: 'Age', dataType: 'integer' },
                { name: 'Weight', dataType: 'double' },
                { name: 'Enrolled', dataType: 'boolean' },
                { name: 'VisitDate', dataType: 'date' },
            ],
        });
    });

    test('reads sample.rds rows and chunked subsets', async () => {
        const data = new DatasetRData(sampleRdsPath);

        await expect(
            data.getData({
                start: 0,
                length: 5,
            }),
        ).resolves.toEqual({
            data: sampleRows,
            lastRow: 4,
            endReached: true,
        });

        await expect(
            data.getData({
                start: 1,
                length: 2,
                filterColumns: ['Enrolled', 'Name'],
            }),
        ).resolves.toEqual({
            data: [
                [false, 'Alice'],
                [true, 'Barbara'],
            ],
            lastRow: 2,
            endReached: false,
        });
    });
});
