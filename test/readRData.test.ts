import path from 'path';

import { DatasetRData } from '../src/index';
import { sampleProjectedObjects, sampleRDataPath, sampleRows, sampleRdsPath } from './rdataTestData';

const projectRoot = path.resolve(__dirname, '..');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const binding = require('node-gyp-build')(projectRoot);
const readRData = binding.readRData;
const readRDataStream = binding.readRDataStream;
const readRds = binding.readRds;

describe('readRData native function', () => {
    test('reads all rows when no optional parameters are provided', () => {
        expect(readRData(sampleRDataPath)).toEqual(sampleRows);
    });

    test('reads with a specified start row', () => {
        expect(readRData(sampleRDataPath, 2)).toEqual(sampleRows.slice(2));
    });

    test('reads a specified number of rows', () => {
        expect(readRData(sampleRDataPath, 0, 2)).toEqual(sampleRows.slice(0, 2));
    });

    test('reads rows with both start row and row count specified', () => {
        expect(readRData(sampleRDataPath, 1, 3)).toEqual(sampleRows.slice(1, 4));
    });

    test('streams rows in chunks and stops early', () => {
        const streamedRows: unknown[][] = [];
        const result = readRDataStream(
            sampleRDataPath,
            2,
            (rows: unknown[][]) => {
                const rowsNeeded = Math.min(4 - streamedRows.length, rows.length);
                streamedRows.push(...rows.slice(0, rowsNeeded));

                if (streamedRows.length === 4) {
                    return rowsNeeded;
                }

                return undefined;
            },
        );

        expect(streamedRows).toEqual(sampleRows.slice(0, 4));
        expect(result.lastRow).toEqual(3);
        expect(result.endReached).toEqual(false);
    });

    test('reads projected columns for selected rows', () => {
        const rows = readRDataStream(
            sampleRDataPath,
            ['Name', 'Sex'],
            [0, 3, 4],
            0,
        );

        expect(rows).toEqual([
            ['Alfred', 'M'],
            ['Carol', 'F'],
            ['Henry', 'M'],
        ]);
    });

    test('reads .rds files through the dedicated export', () => {
        expect(readRds(sampleRdsPath, 0, 2)).toEqual(sampleRows.slice(0, 2));
    });

    test('throws an error with an invalid file path', () => {
        expect(() => {
            readRData(path.join(__dirname, 'data', 'missing.RData'));
        }).toThrow();
    });

    test('throws an error with a negative start row', () => {
        expect(() => {
            readRData(sampleRDataPath, -5);
        }).toThrow(/Row offset must be non-negative/);
    });

    test('throws an error with an invalid row count', () => {
        expect(() => {
            readRData(sampleRDataPath, 0, -5);
        }).toThrow(/Row limit must be positive or -1/);
    });
});

test('Get projected object rows with finite length across multiple chunks for RData', async () => {
    const data = new DatasetRData(sampleRDataPath);
    const rows = await data.getData({
        start: 0,
        length: 3,
        type: 'object',
        filterColumns: ['Weight', 'Name'],
        chunkSize: 2,
    });

    expect(rows).toEqual({
        data: sampleProjectedObjects,
        lastRow: 2,
        endReached: false,
    });
});
