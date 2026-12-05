import DatasetReader, { DatasetReaderOptions } from './datasetReader';
import {
    detectRDataBindingFormat,
    RDataBindingAdapter,
    RDataBindingFormat,
} from './datasetBindings';

export type DatasetRDataOptions = Omit<DatasetReaderOptions, 'format'> & {
    format?: RDataBindingFormat;
};

class DatasetRData extends DatasetReader {
    declare readonly format: RDataBindingFormat;
    protected declare readonly binding: RDataBindingAdapter;

    constructor(filePath: string, options?: DatasetRDataOptions) {
        super(filePath, {
            ...options,
            format: options?.format ?? detectRDataBindingFormat(filePath),
        });
    }
}

export default DatasetRData;
export { DatasetRData };
