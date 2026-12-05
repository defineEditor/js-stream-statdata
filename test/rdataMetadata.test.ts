import { DatasetRData } from '../src/index';
import { sampleRDataPath, sampleRdsPath } from './rdataTestData';

test('Get metadata for .RData', async () => {
    const data = new DatasetRData(sampleRDataPath);
    const metadata = await data.getMetadata();

    expect(metadata).toMatchObject({
        records: 5,
        name: 'sample_dataset',
        label: '',
        columns: [
            { itemOID: 'IT.Name', name: 'Name', dataType: 'string' },
            { itemOID: 'IT.Sex', name: 'Sex', dataType: 'string' },
            { itemOID: 'IT.Age', name: 'Age', dataType: 'integer' },
            { itemOID: 'IT.Weight', name: 'Weight', dataType: 'double' },
            { itemOID: 'IT.Enrolled', name: 'Enrolled', dataType: 'boolean' },
            { itemOID: 'IT.VisitDate', name: 'VisitDate', dataType: 'date' },
        ],
    });
});

test('Get metadata for .rds', async () => {
    const data = new DatasetRData(sampleRdsPath);
    const metadata = await data.getMetadata();

    expect(metadata).toMatchObject({
        records: 5,
        name: 'sample',
        label: '',
        columns: [
            { itemOID: 'IT.Name', name: 'Name', dataType: 'string' },
            { itemOID: 'IT.Sex', name: 'Sex', dataType: 'string' },
            { itemOID: 'IT.Age', name: 'Age', dataType: 'integer' },
            { itemOID: 'IT.Weight', name: 'Weight', dataType: 'double' },
            { itemOID: 'IT.Enrolled', name: 'Enrolled', dataType: 'boolean' },
            { itemOID: 'IT.VisitDate', name: 'VisitDate', dataType: 'date' },
        ],
    });
});
