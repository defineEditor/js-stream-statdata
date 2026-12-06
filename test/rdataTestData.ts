import path from 'path';

export const sampleRDataPath = path.join(__dirname, 'data', 'sample.RData');
export const sampleRdsPath = path.join(__dirname, 'data', 'sample.rds');

export const sampleRows = [
    ['Alfred', 'M', 14, 112.5, true, '2024-01-15'],
    ['Alice', 'F', 13, 84, false, '2024-02-01'],
    ['Barbara', 'F', 13, 98, true, '2024-02-03'],
    ['Carol', 'F', 14, 102.5, null, '2024-02-05'],
    ['Henry', 'M', 14, null, true, '2024-02-07'],
] as const;

export const sampleProjectedObjects = [
    { Weight: 112.5, Name: 'Alfred' },
    { Weight: 84, Name: 'Alice' },
    { Weight: 98, Name: 'Barbara' },
];

export const sampleProjectedRows = [
    [84, 'Alice', 'F'],
    [98, 'Barbara', 'F'],
];
