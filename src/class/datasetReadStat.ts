import DatasetReader, { DatasetReaderOptions } from './datasetReader';
import {
    detectReadStatBindingFormat,
    ReadStatBindingFormat,
} from './datasetBindings';

export type DatasetReadStatOptions = Omit<DatasetReaderOptions, 'format'> & {
    format?: ReadStatBindingFormat;
};

class DatasetReadStat extends DatasetReader {
    declare readonly format: ReadStatBindingFormat;

    constructor(filePath: string, options?: DatasetReadStatOptions) {
        super(filePath, {
            ...options,
            format: options?.format ?? detectReadStatBindingFormat(filePath),
        });
    }
}

export default DatasetReadStat;
export { DatasetReadStat };
