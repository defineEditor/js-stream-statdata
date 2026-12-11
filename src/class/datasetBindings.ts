import path from 'path';
import {
    DatasetFileMetadata,
    ItemDataArray,
} from './../interfaces/datasetSas7BDat';

export type ReadStatBindingFormat =
    | 'sas7bdat'
    | 'xpt'
    | 'dta'
    | 'sav'
    | 'zsav'
    | 'por';

export type RDataBindingFormat = 'rdata' | 'rds';

export type DatasetBindingFormat = ReadStatBindingFormat | RDataBindingFormat;

export type DatasetStreamBinding = {
    (
        filePath: string,
        chunkSize: number,
        onChunk: (
            rows: ItemDataArray[],
            startRow: number,
        ) => void | boolean | number | { stop?: boolean; rowsUsed?: number },
        startRow?: number,
        selectedColumns?: string[],
    ): { lastRow: number; endReached: boolean };
    (
        filePath: string,
        selectedColumns?: string[],
        selectedRows?: number[],
        startRow?: number,
    ): ItemDataArray[];
};

export type DatasetBindingAdapter = {
    format: DatasetBindingFormat;
    read: (
        filePath: string,
        startRow?: number,
        rowCount?: number,
    ) => ItemDataArray[];
    readAsync: (
        filePath: string,
        startRow?: number,
        rowCount?: number,
    ) => Promise<ItemDataArray[]>;
    readStream: DatasetStreamBinding;
    getMetadata: (filePath: string) => DatasetFileMetadata;
};

export type ReadStatStreamBinding = DatasetStreamBinding;
export type ReadStatBindingAdapter = DatasetBindingAdapter;

export interface RDataBindingAdapter extends DatasetBindingAdapter {
    format: RDataBindingFormat;
}

const projectRoot = path.resolve(__dirname, '..', '..');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const binding = require('node-gyp-build')(projectRoot);

const DATASET_BINDINGS: Record<DatasetBindingFormat, DatasetBindingAdapter> = {
    sas7bdat: {
        format: 'sas7bdat',
        read: binding.readSas7bdat,
        readAsync: binding.readSas7bdatAsync,
        readStream: binding.readSas7bdatStream,
        getMetadata: binding.getSAS7BDATMetadata,
    },
    xpt: {
        format: 'xpt',
        read: binding.readXpt,
        readAsync: binding.readXptAsync,
        readStream: binding.readXptStream,
        getMetadata: binding.getXptMetadata,
    },
    dta: {
        format: 'dta',
        read: binding.readDta,
        readAsync: binding.readDtaAsync,
        readStream: binding.readDtaStream,
        getMetadata: binding.getDtaMetadata,
    },
    sav: {
        format: 'sav',
        read: binding.readSav,
        readAsync: binding.readSavAsync,
        readStream: binding.readSavStream,
        getMetadata: binding.getSavMetadata,
    },
    zsav: {
        format: 'zsav',
        read: binding.readZsav,
        readAsync: binding.readZsavAsync,
        readStream: binding.readZsavStream,
        getMetadata: binding.getZsavMetadata,
    },
    por: {
        format: 'por',
        read: binding.readPor,
        readAsync: binding.readPorAsync,
        readStream: binding.readPorStream,
        getMetadata: binding.getPorMetadata,
    },
    rdata: {
        format: 'rdata',
        read: binding.readRData,
        readAsync: binding.readRDataAsync,
        readStream: binding.readRDataStream,
        getMetadata: binding.getRDataMetadata,
    },
    rds: {
        format: 'rds',
        read: binding.readRds,
        readAsync: binding.readRdsAsync,
        readStream: binding.readRdsStream,
        getMetadata: binding.getRdsMetadata,
    },
};

export function getDatasetBinding(
    format: DatasetBindingFormat,
): DatasetBindingAdapter {
    const adapter = DATASET_BINDINGS[format];
    if (adapter === undefined) {
        throw new Error(`Unsupported dataset format ${format}`);
    }
    return adapter;
}

export function getReadStatBinding(
    format: ReadStatBindingFormat,
): ReadStatBindingAdapter {
    if (
        format !== 'sas7bdat' &&
        format !== 'xpt' &&
        format !== 'dta' &&
        format !== 'sav' &&
        format !== 'zsav' &&
        format !== 'por'
    ) {
        throw new Error(`Unsupported ReadStat format ${format}`);
    }
    return getDatasetBinding(format);
}

export function getRDataBinding(
    format: RDataBindingFormat,
): RDataBindingAdapter {
    if (format !== 'rdata' && format !== 'rds') {
        throw new Error(`Unsupported RData format ${format}`);
    }
    return getDatasetBinding(format) as RDataBindingAdapter;
}

export function detectDatasetBindingFormat(
    filePath: string,
): DatasetBindingFormat {
    const lowerCasePath = filePath.toLowerCase();

    if (lowerCasePath.endsWith('.sas7bdat')) {
        return 'sas7bdat';
    }
    if (lowerCasePath.endsWith('.xpt')) {
        return 'xpt';
    }
    if (lowerCasePath.endsWith('.dta')) {
        return 'dta';
    }
    if (lowerCasePath.endsWith('.zsav')) {
        return 'zsav';
    }
    if (lowerCasePath.endsWith('.sav')) {
        return 'sav';
    }
    if (lowerCasePath.endsWith('.por')) {
        return 'por';
    }
    if (lowerCasePath.endsWith('.rdata')) {
        return 'rdata';
    }
    if (lowerCasePath.endsWith('.rds')) {
        return 'rds';
    }

    throw new Error(`Unsupported file format for ${filePath}`);
}

export function detectReadStatBindingFormat(
    filePath: string,
): ReadStatBindingFormat {
    const format = detectDatasetBindingFormat(filePath);
    if (format === 'rdata' || format === 'rds') {
        throw new Error(
            `ReadStat readers support .sas7bdat, .xpt, .dta, .sav, .zsav, and .por files. Got ${filePath}`,
        );
    }
    return format;
}

export function detectRDataBindingFormat(
    filePath: string,
): RDataBindingFormat {
    const format = detectDatasetBindingFormat(filePath);
    if (format !== 'rdata' && format !== 'rds') {
        throw new Error(
            `RData readers support .RData and .rds files. Got ${filePath}`,
        );
    }
    return format;
}

export function resolveSpssBindingFormat(
    filePath: string,
): 'sav' | 'zsav' | 'por' {
    const format = detectReadStatBindingFormat(filePath);
    if (format !== 'sav' && format !== 'zsav' && format !== 'por') {
        throw new Error(
            `SPSS readers support .sav, .zsav, and .por files. Got ${filePath}`,
        );
    }
    return format;
}
