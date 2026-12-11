import DatasetReader, {
    DatasetFormat,
    DatasetReaderOptions,
} from './class/datasetReader';
import DatasetReadStat, { DatasetReadStatOptions } from './class/datasetReadStat';
import DatasetSas7BDat from './class/datasetSas7BDat';
import DatasetXpt from './class/datasetXpt';
import DatasetStata from './class/datasetStata';
import DatasetSpss from './class/datasetSpss';
import DatasetRData, { DatasetRDataOptions } from './class/datasetRData';
import {
    DatasetBindingFormat,
    detectDatasetBindingFormat,
    RDataBindingFormat,
    ReadStatBindingFormat,
} from './class/datasetBindings';

export function createDatasetReader(
    filePath: string,
    options?: DatasetReaderOptions,
): DatasetReader {
    const format = options?.format ?? detectDatasetBindingFormat(filePath);

    if (format === 'sas7bdat') {
        return new DatasetSas7BDat(filePath, options);
    }
    if (format === 'xpt') {
        return new DatasetXpt(filePath, options);
    }
    if (format === 'dta') {
        return new DatasetStata(filePath, options);
    }
    if (format === 'rdata' || format === 'rds') {
        return new DatasetRData(filePath, { ...options, format });
    }

    return new DatasetSpss(filePath, options);
}

export default DatasetSas7BDat;
export {
    DatasetReader,
    DatasetReadStat,
    DatasetSas7BDat,
    DatasetXpt,
    DatasetStata,
    DatasetSpss,
    DatasetRData,
};
export type {
    DatasetBindingFormat,
    DatasetFormat,
    ReadStatBindingFormat,
    RDataBindingFormat,
    DatasetReaderOptions,
    DatasetReadStatOptions,
    DatasetRDataOptions,
};
