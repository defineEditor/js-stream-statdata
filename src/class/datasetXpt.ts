import DatasetReadStat, { DatasetReadStatOptions } from './datasetReadStat';

class DatasetXpt extends DatasetReadStat {
    constructor(
        filePath: string,
        options?: Omit<DatasetReadStatOptions, 'format'>,
    ) {
        super(filePath, { ...options, format: 'xpt' });
    }
}

export default DatasetXpt;
export { DatasetXpt };
