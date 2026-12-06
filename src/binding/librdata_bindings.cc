#include <napi.h>

#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <ctime>
#include <cstring>
#include <iomanip>
#include <limits>
#include <memory>
#include <set>
#include <sstream>
#include <string>
#include <vector>

#include "rdata.h"

namespace {

enum ObsType { OBS_STRING, OBS_DOUBLE, OBS_INT, OBS_BOOL, OBS_NULL };

struct ObsValue {
    ObsType type;
    std::string str_val;
    double dbl_val;
    int32_t int_val;
    bool bool_val;

    ObsValue() : type(OBS_NULL), dbl_val(0), int_val(0), bool_val(false) {}
};

struct parsed_column_t {
    std::string name;
    std::string label;
    std::string data_type;
    std::string display_format;
    size_t length;
    rdata_type_t source_type;
    std::vector<ObsValue> values;
    std::vector<std::string> levels;

    parsed_column_t() : length(0), source_type(RDATA_TYPE_STRING) {}
};

struct parsed_dataset_t {
    std::string table_name;
    std::string file_format;
    std::string compression;
    std::string header_line;
    std::string source_version;
    long row_count;
    int32_t file_format_version;
    int active_column_index;
    int active_text_column_index;
    int active_levels_column_index;
    int row_name_count;
    bool stopped_after_first_table;
    std::vector<std::string> pending_column_names;
    std::vector<parsed_column_t> columns;
    std::string parser_error;

    parsed_dataset_t() :
        row_count(-1),
        file_format_version(0),
        active_column_index(-1),
        active_text_column_index(-1),
        active_levels_column_index(-1),
        row_name_count(0),
        stopped_after_first_table(false) {}
};

using obs_row_t = std::vector<ObsValue>;
using obs_rows_t = std::vector<obs_row_t>;

static const char *safe_cstring(const char *value) {
    return value != nullptr ? value : "";
}

static std::string file_stem_from_path(const std::string& filePath) {
    size_t slashIndex = filePath.find_last_of("/\\");
    const std::string fileName =
        slashIndex == std::string::npos
            ? filePath
            : filePath.substr(slashIndex + 1);
    size_t dotIndex = fileName.find_last_of('.');
    if (dotIndex == std::string::npos) {
        return fileName;
    }
    return fileName.substr(0, dotIndex);
}

static std::string lower_case_copy(const std::string& value) {
    std::string result = value;
    std::transform(result.begin(), result.end(), result.begin(), [](unsigned char ch) {
        return static_cast<char>(std::tolower(ch));
    });
    return result;
}

static bool has_suffix(const std::string& value, const std::string& suffix) {
    if (value.size() < suffix.size()) {
        return false;
    }
    return value.compare(value.size() - suffix.size(), suffix.size(), suffix) == 0;
}

static std::string compression_type_to_string(rdata_compression_t compression) {
    switch (compression) {
        case RDATA_COMPRESSION_NONE:
            return "NONE";
        case RDATA_COMPRESSION_GZIP:
            return "GZIP";
        case RDATA_COMPRESSION_BZIP2:
            return "BZIP2";
        case RDATA_COMPRESSION_LZMA:
            return "LZMA";
        default:
            return "UNKNOWN";
    }
}

static std::string rdata_type_to_metadata_type(rdata_type_t type) {
    switch (type) {
        case RDATA_TYPE_STRING:
            return "text";
        case RDATA_TYPE_INT32:
            return "integer";
        case RDATA_TYPE_REAL:
            return "double";
        case RDATA_TYPE_LOGICAL:
            return "boolean";
        case RDATA_TYPE_TIMESTAMP:
            return "datetime";
        case RDATA_TYPE_DATE:
            return "date";
        default:
            return "text";
    }
}

static bool is_missing_int32(int32_t value) {
    return value == std::numeric_limits<int32_t>::min();
}

static ObsValue make_double_value(double value) {
    ObsValue obs;
    if (std::isnan(value)) {
        return obs;
    }
    obs.type = OBS_DOUBLE;
    obs.dbl_val = value;
    return obs;
}

static ObsValue make_int_value(int32_t value) {
    ObsValue obs;
    if (is_missing_int32(value)) {
        return obs;
    }
    obs.type = OBS_INT;
    obs.int_val = value;
    return obs;
}

static ObsValue make_bool_value(int32_t value) {
    ObsValue obs;
    if (is_missing_int32(value)) {
        return obs;
    }
    obs.type = OBS_BOOL;
    obs.bool_val = value != 0;
    return obs;
}

static ObsValue make_string_value(const char *value) {
    ObsValue obs;
    if (value == nullptr) {
        return obs;
    }
    obs.type = OBS_STRING;
    obs.str_val = value;
    return obs;
}

static std::string format_iso8601_date(double value) {
    if (!std::isfinite(value)) {
        return "";
    }

    const std::time_t timestamp = static_cast<std::time_t>(std::llround(value * 86400.0));
    const std::tm *utcTime = std::gmtime(&timestamp);
    if (utcTime == nullptr) {
        return "";
    }

    std::ostringstream stream;
    stream << std::setfill('0')
           << std::setw(4) << (utcTime->tm_year + 1900) << '-'
           << std::setw(2) << (utcTime->tm_mon + 1) << '-'
           << std::setw(2) << utcTime->tm_mday;
    return stream.str();
}

static std::string format_iso8601_datetime(double value) {
    if (!std::isfinite(value)) {
        return "";
    }

    const std::time_t timestamp = static_cast<std::time_t>(std::llround(value));
    const std::tm *utcTime = std::gmtime(&timestamp);
    if (utcTime == nullptr) {
        return "";
    }

    std::ostringstream stream;
    stream << std::setfill('0')
           << std::setw(4) << (utcTime->tm_year + 1900) << '-'
           << std::setw(2) << (utcTime->tm_mon + 1) << '-'
           << std::setw(2) << utcTime->tm_mday << 'T'
           << std::setw(2) << utcTime->tm_hour << ':'
           << std::setw(2) << utcTime->tm_min << ':'
           << std::setw(2) << utcTime->tm_sec << 'Z';
    return stream.str();
}

static Napi::Value convert_obs_value(
    Napi::Env env,
    const ObsValue& obs,
    rdata_type_t source_type
) {
    switch (obs.type) {
        case OBS_STRING:
            return Napi::String::New(env, obs.str_val);
        case OBS_INT:
            return Napi::Number::New(env, obs.int_val);
        case OBS_DOUBLE: {
            if (source_type == RDATA_TYPE_DATE) {
                const std::string isoDate = format_iso8601_date(obs.dbl_val);
                if (!isoDate.empty()) {
                    return Napi::String::New(env, isoDate);
                }
            } else if (source_type == RDATA_TYPE_TIMESTAMP) {
                const std::string isoDateTime = format_iso8601_datetime(obs.dbl_val);
                if (!isoDateTime.empty()) {
                    return Napi::String::New(env, isoDateTime);
                }
            }
            return Napi::Number::New(env, obs.dbl_val);
        }
        case OBS_BOOL:
            return Napi::Boolean::New(env, obs.bool_val);
        default:
            return env.Null();
    }
}

static std::vector<std::string> parseStringArray(const Napi::Value& value, const char *fieldName) {
    std::vector<std::string> result;
    if (value.IsUndefined() || value.IsNull()) {
        return result;
    }
    if (!value.IsArray()) {
        throw Napi::TypeError::New(value.Env(), std::string(fieldName) + " must be an array of strings");
    }

    Napi::Array values = value.As<Napi::Array>();
    result.reserve(values.Length());
    for (uint32_t index = 0; index < values.Length(); index++) {
        Napi::Value entry = values.Get(index);
        if (!entry.IsString()) {
            throw Napi::TypeError::New(value.Env(), std::string(fieldName) + " must be an array of strings");
        }
        result.push_back(entry.As<Napi::String>().Utf8Value());
    }

    return result;
}

static std::vector<long> parseLongArray(const Napi::Value& value, const char *fieldName) {
    std::vector<long> result;
    if (value.IsUndefined() || value.IsNull()) {
        return result;
    }
    if (!value.IsArray()) {
        throw Napi::TypeError::New(value.Env(), std::string(fieldName) + " must be an array of integers");
    }

    Napi::Array values = value.As<Napi::Array>();
    result.reserve(values.Length());
    for (uint32_t index = 0; index < values.Length(); index++) {
        Napi::Value entry = values.Get(index);
        if (!entry.IsNumber()) {
            throw Napi::TypeError::New(value.Env(), std::string(fieldName) + " must be an array of integers");
        }

        long rowNumber = entry.As<Napi::Number>().Int64Value();
        if (rowNumber < 0) {
            throw Napi::RangeError::New(value.Env(), std::string(fieldName) + " values must be non-negative");
        }
        result.push_back(rowNumber);
    }

    std::sort(result.begin(), result.end());
    result.erase(std::unique(result.begin(), result.end()), result.end());

    return result;
}

static bool parse_stream_callback_result(
    napi_env env,
    napi_value callbackValue,
    bool *stopRequested,
    size_t *rowsUsed,
    std::string *errorMessage
) {
    napi_valuetype callbackType = napi_undefined;
    if (napi_typeof(env, callbackValue, &callbackType) != napi_ok) {
        *errorMessage = "Failed to inspect stream callback return value";
        return false;
    }

    if (callbackType == napi_boolean) {
        bool parsedStopRequested = false;
        if (napi_get_value_bool(env, callbackValue, &parsedStopRequested) == napi_ok) {
            *stopRequested = parsedStopRequested;
        }
        return true;
    }

    if (callbackType == napi_number) {
        double parsedRowsUsed = 0;
        if (napi_get_value_double(env, callbackValue, &parsedRowsUsed) == napi_ok) {
            *stopRequested = true;
            *rowsUsed = parsedRowsUsed > 0 ? static_cast<size_t>(parsedRowsUsed) : 0;
        }
        return true;
    }

    if (callbackType == napi_object) {
        bool hasStop = false;
        if (napi_has_named_property(env, callbackValue, "stop", &hasStop) == napi_ok && hasStop) {
            napi_value stopValue = nullptr;
            if (napi_get_named_property(env, callbackValue, "stop", &stopValue) == napi_ok) {
                bool parsedStopRequested = false;
                if (napi_get_value_bool(env, stopValue, &parsedStopRequested) == napi_ok) {
                    *stopRequested = parsedStopRequested;
                }
            }
        }

        bool hasRowsUsed = false;
        if (napi_has_named_property(env, callbackValue, "rowsUsed", &hasRowsUsed) == napi_ok && hasRowsUsed) {
            napi_value rowsUsedValue = nullptr;
            if (napi_get_named_property(env, callbackValue, "rowsUsed", &rowsUsedValue) == napi_ok) {
                double parsedRowsUsed = 0;
                if (napi_get_value_double(env, rowsUsedValue, &parsedRowsUsed) == napi_ok) {
                    *rowsUsed = parsedRowsUsed > 0 ? static_cast<size_t>(parsedRowsUsed) : 0;
                    *stopRequested = true;
                }
            }
        }
    }

    return true;
}

static void handle_parser_error(const char *error_message, void *ctx) {
    parsed_dataset_t *dataset = static_cast<parsed_dataset_t *>(ctx);
    dataset->parser_error = safe_cstring(error_message);
}

static int handle_header(
    rdata_compression_t compression,
    const char *header_line,
    const rdata_header_t *header,
    void *ctx
) {
    parsed_dataset_t *dataset = static_cast<parsed_dataset_t *>(ctx);
    dataset->compression = compression_type_to_string(compression);
    dataset->header_line = safe_cstring(header_line);
    dataset->file_format = dataset->header_line.rfind("RDX", 0) == 0 ? "RDATA" : "RDS";

    if (header != nullptr) {
        dataset->file_format_version = header->format_version;
        dataset->source_version = std::to_string(header->writer_version);
    }

    return 0;
}

static int handle_table(const char *name, void *ctx) {
    parsed_dataset_t *dataset = static_cast<parsed_dataset_t *>(ctx);
    if (!dataset->table_name.empty()) {
        dataset->stopped_after_first_table = true;
        return 1;
    }

    dataset->table_name = safe_cstring(name);
    return 0;
}

static int handle_column_name(const char *value, int index, void *ctx) {
    parsed_dataset_t *dataset = static_cast<parsed_dataset_t *>(ctx);
    if (index < 0) {
        return 0;
    }

    const size_t columnIndex = static_cast<size_t>(index);
    const std::string columnName = safe_cstring(value);
    if (columnIndex < dataset->columns.size()) {
        dataset->columns[columnIndex].name = columnName;
        if (dataset->columns[columnIndex].label.empty()) {
            dataset->columns[columnIndex].label = columnName;
        }
    } else {
        if (dataset->pending_column_names.size() <= columnIndex) {
            dataset->pending_column_names.resize(columnIndex + 1);
        }
        dataset->pending_column_names[columnIndex] = columnName;
    }

    return 0;
}

static int handle_row_name(const char *value, int index, void *ctx) {
    parsed_dataset_t *dataset = static_cast<parsed_dataset_t *>(ctx);
    (void)value;
    if (index >= 0 && dataset->row_name_count < index + 1) {
        dataset->row_name_count = index + 1;
    }
    return 0;
}

static int handle_text_value(const char *value, int index, void *ctx) {
    parsed_dataset_t *dataset = static_cast<parsed_dataset_t *>(ctx);
    if (dataset->active_text_column_index < 0) {
        return 1;
    }

    parsed_column_t& column = dataset->columns[dataset->active_text_column_index];
    if (index < 0 || static_cast<size_t>(index) >= column.values.size()) {
        return 1;
    }

    column.values[index] = make_string_value(value);
    if (value != nullptr) {
        column.length = std::max(column.length, std::strlen(value));
    }

    return 0;
}

static int handle_value_label(const char *value, int index, void *ctx) {
    parsed_dataset_t *dataset = static_cast<parsed_dataset_t *>(ctx);
    if (dataset->active_levels_column_index < 0) {
        return 0;
    }

    parsed_column_t& column = dataset->columns[dataset->active_levels_column_index];
    if (index < 0) {
        return 0;
    }

    if (column.levels.size() <= static_cast<size_t>(index)) {
        column.levels.resize(static_cast<size_t>(index) + 1);
    }
    column.levels[static_cast<size_t>(index)] = safe_cstring(value);
    return 0;
}

static int handle_column(const char *name, rdata_type_t type, void *data, long count, void *ctx) {
    parsed_dataset_t *dataset = static_cast<parsed_dataset_t *>(ctx);
    if (count < 0) {
        return 1;
    }

    if (dataset->row_count < 0) {
        dataset->row_count = count;
    }

    parsed_column_t column;
    column.name = safe_cstring(name);
    column.label = column.name;
    column.data_type = rdata_type_to_metadata_type(type);
    column.source_type = type;
    column.values.resize(static_cast<size_t>(count));

    if (type == RDATA_TYPE_STRING) {
        dataset->columns.push_back(std::move(column));
        dataset->active_column_index = static_cast<int>(dataset->columns.size()) - 1;
        dataset->active_text_column_index = dataset->active_column_index;
        dataset->active_levels_column_index = -1;
        return 0;
    }

    if (type == RDATA_TYPE_INT32) {
        int32_t *values = static_cast<int32_t *>(data);
        for (long index = 0; index < count; index++) {
            column.values[static_cast<size_t>(index)] = make_int_value(values[index]);
        }
    } else if (type == RDATA_TYPE_LOGICAL) {
        int32_t *values = static_cast<int32_t *>(data);
        for (long index = 0; index < count; index++) {
            column.values[static_cast<size_t>(index)] = make_bool_value(values[index]);
        }
    } else {
        double *values = static_cast<double *>(data);
        for (long index = 0; index < count; index++) {
            column.values[static_cast<size_t>(index)] = make_double_value(values[index]);
        }
        if (type == RDATA_TYPE_DATE) {
            column.display_format = "Date";
        } else if (type == RDATA_TYPE_TIMESTAMP) {
            column.display_format = "POSIXct";
        }
    }

    dataset->columns.push_back(std::move(column));
    dataset->active_column_index = static_cast<int>(dataset->columns.size()) - 1;
    dataset->active_text_column_index = -1;
    dataset->active_levels_column_index = type == RDATA_TYPE_INT32 ? dataset->active_column_index : -1;
    return 0;
}

static void finalize_dataset(parsed_dataset_t *dataset, const std::string& filePath) {
    for (size_t index = 0; index < dataset->pending_column_names.size(); index++) {
        if (index >= dataset->columns.size()) {
            break;
        }
        if (!dataset->pending_column_names[index].empty()) {
            dataset->columns[index].name = dataset->pending_column_names[index];
            if (dataset->columns[index].label.empty()) {
                dataset->columns[index].label = dataset->pending_column_names[index];
            }
        }
    }

    for (size_t index = 0; index < dataset->columns.size(); index++) {
        parsed_column_t& column = dataset->columns[index];
        if (column.name.empty()) {
            column.name = "column" + std::to_string(index + 1);
        }
        if (column.label.empty()) {
            column.label = column.name;
        }
    }

    if (dataset->row_count < 0) {
        dataset->row_count = dataset->row_name_count;
    }
    if (dataset->row_count < 0) {
        dataset->row_count = 0;
    }

    if (dataset->table_name.empty()) {
        dataset->table_name = file_stem_from_path(filePath);
    }

    if (dataset->file_format.empty()) {
        const std::string lowerPath = lower_case_copy(filePath);
        dataset->file_format = has_suffix(lowerPath, ".rds") ? "RDS" : "RDATA";
    }
    if (dataset->compression.empty()) {
        dataset->compression = "NONE";
    }
}

static rdata_error_t parse_dataset_file(const std::string& filePath, parsed_dataset_t *dataset) {
    rdata_parser_t *parser = rdata_parser_init();
    rdata_set_error_handler(parser, &handle_parser_error);
    rdata_set_header_handler(parser, &handle_header);
    rdata_set_table_handler(parser, &handle_table);
    rdata_set_column_handler(parser, &handle_column);
    rdata_set_column_name_handler(parser, &handle_column_name);
    rdata_set_row_name_handler(parser, &handle_row_name);
    rdata_set_text_value_handler(parser, &handle_text_value);
    rdata_set_value_label_handler(parser, &handle_value_label);

    rdata_error_t error = rdata_parse(parser, filePath.c_str(), dataset);
    rdata_parser_free(parser);

    finalize_dataset(dataset, filePath);

    if (error == RDATA_ERROR_USER_ABORT && dataset->stopped_after_first_table) {
        return RDATA_OK;
    }

    return error;
}

static std::vector<size_t> resolve_selected_columns(
    const parsed_dataset_t& dataset,
    const std::vector<std::string>& selectedColumns
) {
    std::vector<size_t> result;
    if (selectedColumns.empty()) {
        result.reserve(dataset.columns.size());
        for (size_t index = 0; index < dataset.columns.size(); index++) {
            result.push_back(index);
        }
        return result;
    }

    result.reserve(selectedColumns.size());
    for (const std::string& selectedColumn : selectedColumns) {
        for (size_t index = 0; index < dataset.columns.size(); index++) {
            if (dataset.columns[index].name == selectedColumn) {
                result.push_back(index);
                break;
            }
        }
    }
    return result;
}

static obs_row_t build_row(
    const parsed_dataset_t& dataset,
    long rowIndex,
    const std::vector<size_t>& selectedColumnIndices
) {
    obs_row_t row;
    row.reserve(selectedColumnIndices.size());
    for (size_t columnIndex : selectedColumnIndices) {
        row.push_back(dataset.columns[columnIndex].values[static_cast<size_t>(rowIndex)]);
    }
    return row;
}

static obs_rows_t materialize_rows(
    const parsed_dataset_t& dataset,
    const std::vector<size_t>& selectedColumnIndices,
    long startRow,
    long rowLimit,
    const std::vector<long>& selectedRows
) {
    obs_rows_t rows;
    const long safeStartRow = std::max(0L, startRow);

    if (!selectedRows.empty()) {
        rows.reserve(selectedRows.size());
        for (long rowIndex : selectedRows) {
            if (rowIndex < safeStartRow || rowIndex >= dataset.row_count) {
                continue;
            }
            rows.push_back(build_row(dataset, rowIndex, selectedColumnIndices));
        }
        return rows;
    }

    if (safeStartRow >= dataset.row_count) {
        return rows;
    }

    long endRow = dataset.row_count;
    if (rowLimit != -1) {
        endRow = std::min(dataset.row_count, safeStartRow + rowLimit);
    }

    rows.reserve(static_cast<size_t>(std::max(0L, endRow - safeStartRow)));
    for (long rowIndex = safeStartRow; rowIndex < endRow; rowIndex++) {
        rows.push_back(build_row(dataset, rowIndex, selectedColumnIndices));
    }

    return rows;
}

static Napi::Array build_js_rows(
    Napi::Env env,
    const parsed_dataset_t& dataset,
    const std::vector<size_t>& selectedColumnIndices,
    const obs_rows_t& rows
) {
    Napi::Array result = Napi::Array::New(env, rows.size());
    for (size_t rowIndex = 0; rowIndex < rows.size(); rowIndex++) {
        Napi::Array row = Napi::Array::New(env, rows[rowIndex].size());
        for (size_t columnIndex = 0; columnIndex < rows[rowIndex].size(); columnIndex++) {
            const size_t sourceColumnIndex = selectedColumnIndices[columnIndex];
            row.Set(
                columnIndex,
                convert_obs_value(
                    env,
                    rows[rowIndex][columnIndex],
                    dataset.columns[sourceColumnIndex].source_type
                )
            );
        }
        result.Set(rowIndex, row);
    }
    return result;
}

static Napi::Object build_metadata_object(
    Napi::Env env,
    const parsed_dataset_t& dataset,
    const std::string& filePath
) {
    Napi::Object metadata = Napi::Object::New(env);
    metadata.Set("records", Napi::Number::New(env, dataset.row_count));
    metadata.Set("name", Napi::String::New(env, dataset.table_name));
    metadata.Set("label", Napi::String::New(env, ""));
    metadata.Set("filePath", Napi::String::New(env, filePath));
    metadata.Set("fileFormat", Napi::String::New(env, dataset.file_format));
    metadata.Set("compression", Napi::String::New(env, dataset.compression));
    metadata.Set("fileFormatVersion", Napi::Number::New(env, dataset.file_format_version));

    Napi::Object sourceSystem = Napi::Object::New(env);
    sourceSystem.Set("name", Napi::String::New(env, "R"));
    if (!dataset.source_version.empty()) {
        sourceSystem.Set("version", Napi::String::New(env, dataset.source_version));
    }
    metadata.Set("sourceSystem", sourceSystem);

    Napi::Array columns = Napi::Array::New(env, dataset.columns.size());
    for (size_t index = 0; index < dataset.columns.size(); index++) {
        const parsed_column_t& column = dataset.columns[index];
        Napi::Object jsColumn = Napi::Object::New(env);
        jsColumn.Set("itemOID", Napi::String::New(env, "IT." + column.name));
        jsColumn.Set("name", Napi::String::New(env, column.name));
        jsColumn.Set("label", Napi::String::New(env, column.label));
        jsColumn.Set("dataType", Napi::String::New(env, column.data_type));
        if (column.length > 0) {
            jsColumn.Set("length", Napi::Number::New(env, column.length));
        }
        if (!column.display_format.empty()) {
            jsColumn.Set("displayFormat", Napi::String::New(env, column.display_format));
        }
        columns.Set(index, jsColumn);
    }
    metadata.Set("columns", columns);

    return metadata;
}

static void throw_parse_error(
    Napi::Env env,
    const parsed_dataset_t& dataset,
    rdata_error_t error,
    const std::string& action
) {
    std::string message = "Failed to ";
    message += action;
    message += ": ";
    if (!dataset.parser_error.empty()) {
        message += dataset.parser_error;
    } else {
        message += rdata_error_message(error);
    }
    Napi::Error::New(env, message).ThrowAsJavaScriptException();
}

static Napi::Value read_rows_sync(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Wrong number of arguments").ThrowAsJavaScriptException();
        return env.Null();
    }

    std::string filePath = info[0].As<Napi::String>().Utf8Value();
    long startRow = 0;
    long rowLimit = -1;

    if (info.Length() > 1 && info[1].IsNumber()) {
        startRow = info[1].As<Napi::Number>().Int64Value();
        if (startRow < 0) {
            Napi::RangeError::New(env, "Row offset must be non-negative").ThrowAsJavaScriptException();
            return env.Null();
        }
    }

    if (info.Length() > 2 && info[2].IsNumber()) {
        rowLimit = info[2].As<Napi::Number>().Int64Value();
        if (rowLimit < -1) {
            Napi::RangeError::New(env, "Row limit must be positive or -1 (for all records)").ThrowAsJavaScriptException();
            return env.Null();
        }
    }

    parsed_dataset_t dataset;
    rdata_error_t error = parse_dataset_file(filePath, &dataset);
    if (error != RDATA_OK) {
        throw_parse_error(env, dataset, error, "parse RData file");
        return env.Null();
    }

    std::vector<size_t> selectedColumnIndices = resolve_selected_columns(dataset, {});
    obs_rows_t rows = materialize_rows(dataset, selectedColumnIndices, startRow, rowLimit, {});
    return build_js_rows(env, dataset, selectedColumnIndices, rows);
}

class RDataReadWorker : public Napi::AsyncWorker {
public:
    RDataReadWorker(Napi::Env env, const std::string& filePath, long startRow, long rowLimit) :
        Napi::AsyncWorker(env),
        env(env),
        filePath(filePath),
        startRow(startRow),
        rowLimit(rowLimit),
        deferred(Napi::Promise::Deferred::New(env)) {}

    Napi::Promise GetPromise() { return deferred.Promise(); }

protected:
    void Execute() override {
        rdata_error_t error = parse_dataset_file(filePath, &dataset);
        if (error != RDATA_OK) {
            errorMessage = dataset.parser_error.empty() ? rdata_error_message(error) : dataset.parser_error;
            SetError(errorMessage);
            return;
        }

        selectedColumnIndices = resolve_selected_columns(dataset, {});
        rows = materialize_rows(dataset, selectedColumnIndices, startRow, rowLimit, {});
    }

    void OnOK() override {
        deferred.Resolve(build_js_rows(Env(), dataset, selectedColumnIndices, rows));
    }

    void OnError(const Napi::Error& error) override {
        deferred.Reject(error.Value());
    }

private:
    Napi::Env env;
    std::string filePath;
    long startRow;
    long rowLimit;
    std::string errorMessage;
    obs_rows_t rows;
    std::vector<size_t> selectedColumnIndices;
    parsed_dataset_t dataset;
    Napi::Promise::Deferred deferred;
};

static Napi::Value read_rows_async(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Wrong number of arguments").ThrowAsJavaScriptException();
        return env.Null();
    }

    std::string filePath = info[0].As<Napi::String>().Utf8Value();
    long startRow = 0;
    long rowLimit = -1;

    if (info.Length() > 1 && info[1].IsNumber()) {
        startRow = info[1].As<Napi::Number>().Int64Value();
        if (startRow < 0) {
            Napi::RangeError::New(env, "Row offset must be non-negative").ThrowAsJavaScriptException();
            return env.Null();
        }
    }

    if (info.Length() > 2 && info[2].IsNumber()) {
        rowLimit = info[2].As<Napi::Number>().Int64Value();
        if (rowLimit < -1) {
            Napi::RangeError::New(env, "Row limit must be positive or -1 (for all records)").ThrowAsJavaScriptException();
            return env.Null();
        }
    }

    RDataReadWorker *worker = new RDataReadWorker(env, filePath, startRow, rowLimit);
    worker->Queue();
    return worker->GetPromise();
}

static Napi::Value get_metadata(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Wrong number of arguments").ThrowAsJavaScriptException();
        return env.Null();
    }

    std::string filePath = info[0].As<Napi::String>().Utf8Value();
    parsed_dataset_t dataset;
    rdata_error_t error = parse_dataset_file(filePath, &dataset);
    if (error != RDATA_OK) {
        throw_parse_error(env, dataset, error, "read RData metadata");
        return env.Null();
    }

    return build_metadata_object(env, dataset, filePath);
}

static Napi::Value read_rows_stream(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Wrong number of arguments").ThrowAsJavaScriptException();
        return env.Null();
    }

    std::string filePath = info[0].As<Napi::String>().Utf8Value();
    const bool isStreamingMode =
        info.Length() > 2 &&
        info[1].IsNumber() &&
        info[2].IsFunction();

    parsed_dataset_t dataset;
    rdata_error_t error = parse_dataset_file(filePath, &dataset);
    if (error != RDATA_OK) {
        throw_parse_error(env, dataset, error, "parse RData file");
        return env.Null();
    }

    if (!isStreamingMode) {
        std::vector<std::string> selectedColumns;
        std::vector<long> selectedRows;
        long rowOffset = 0;

        try {
            if (info.Length() > 1) {
                selectedColumns = parseStringArray(info[1], "Selected columns");
            }
            if (info.Length() > 2) {
                selectedRows = parseLongArray(info[2], "Selected rows");
            }
        } catch (const Napi::Error& errorValue) {
            errorValue.ThrowAsJavaScriptException();
            return env.Null();
        }

        if (info.Length() > 3 && info[3].IsNumber()) {
            rowOffset = info[3].As<Napi::Number>().Int64Value();
            if (rowOffset < 0) {
                Napi::RangeError::New(env, "Row offset must be non-negative").ThrowAsJavaScriptException();
                return env.Null();
            }
        } else if (!selectedRows.empty()) {
            rowOffset = selectedRows.front();
        }

        const std::vector<size_t> selectedColumnIndices = resolve_selected_columns(dataset, selectedColumns);
        const obs_rows_t rows = materialize_rows(
            dataset,
            selectedColumnIndices,
            rowOffset,
            -1,
            selectedRows
        );
        return build_js_rows(env, dataset, selectedColumnIndices, rows);
    }

    long chunkSize = info[1].As<Napi::Number>().Int64Value();
    if (chunkSize <= 0) {
        Napi::RangeError::New(env, "Chunk size must be a positive integer").ThrowAsJavaScriptException();
        return env.Null();
    }

    Napi::Function callback = info[2].As<Napi::Function>();
    long rowOffset = 0;
    if (info.Length() > 3 && info[3].IsNumber()) {
        rowOffset = info[3].As<Napi::Number>().Int64Value();
        if (rowOffset < 0) {
            Napi::RangeError::New(env, "Row offset must be non-negative").ThrowAsJavaScriptException();
            return env.Null();
        }
    }

    std::vector<std::string> selectedColumns;
    try {
        if (info.Length() > 4) {
            selectedColumns = parseStringArray(info[4], "Selected columns");
        }
    } catch (const Napi::Error& errorValue) {
        errorValue.ThrowAsJavaScriptException();
        return env.Null();
    }

    const std::vector<size_t> selectedColumnIndices = resolve_selected_columns(dataset, selectedColumns);
    long safeStartRow = std::max(0L, rowOffset);
    long lastRow = safeStartRow - 1;
    bool stopRequested = false;

    for (long chunkStart = safeStartRow; chunkStart < dataset.row_count; chunkStart += chunkSize) {
        const long remaining = dataset.row_count - chunkStart;
        const long currentChunkSize = std::min(chunkSize, remaining);
        const obs_rows_t chunkRows = materialize_rows(
            dataset,
            selectedColumnIndices,
            chunkStart,
            currentChunkSize,
            {}
        );

        const Napi::Array jsRows = build_js_rows(env, dataset, selectedColumnIndices, chunkRows);
        napi_value callbackArgs[2] = {
            jsRows,
            Napi::Number::New(env, chunkStart),
        };
        napi_value callbackValue = nullptr;
        napi_status callbackStatus = napi_call_function(
            env,
            env.Global(),
            callback,
            2,
            callbackArgs,
            &callbackValue
        );

        if (callbackStatus != napi_ok || env.IsExceptionPending()) {
            const std::string message = env.GetAndClearPendingException().Message();
            Napi::Error::New(env, message).ThrowAsJavaScriptException();
            return env.Null();
        }

        size_t rowsUsed = chunkRows.size();
        std::string callbackError;
        if (!parse_stream_callback_result(env, callbackValue, &stopRequested, &rowsUsed, &callbackError)) {
            Napi::Error::New(env, callbackError).ThrowAsJavaScriptException();
            return env.Null();
        }

        if (rowsUsed > chunkRows.size()) {
            rowsUsed = chunkRows.size();
        }

        if (rowsUsed == 0) {
            lastRow = chunkStart - 1;
        } else {
            lastRow = chunkStart + static_cast<long>(rowsUsed) - 1;
        }

        if (stopRequested) {
            break;
        }
    }

    Napi::Object result = Napi::Object::New(env);
    result.Set("lastRow", Napi::Number::New(env, lastRow));
    result.Set("endReached", Napi::Boolean::New(env, !stopRequested && lastRow >= dataset.row_count - 1));
    return result;
}

static Napi::Value ReadRData(const Napi::CallbackInfo& info) {
    return read_rows_sync(info);
}

static Napi::Value ReadRDataAsync(const Napi::CallbackInfo& info) {
    return read_rows_async(info);
}

static Napi::Value ReadRDataStream(const Napi::CallbackInfo& info) {
    return read_rows_stream(info);
}

static Napi::Value GetRDataMetadata(const Napi::CallbackInfo& info) {
    return get_metadata(info);
}

static Napi::Value ReadRds(const Napi::CallbackInfo& info) {
    return read_rows_sync(info);
}

static Napi::Value ReadRdsAsync(const Napi::CallbackInfo& info) {
    return read_rows_async(info);
}

static Napi::Value ReadRdsStream(const Napi::CallbackInfo& info) {
    return read_rows_stream(info);
}

static Napi::Value GetRdsMetadata(const Napi::CallbackInfo& info) {
    return get_metadata(info);
}

}  // namespace

Napi::Object InitRData(Napi::Env env, Napi::Object exports) {
    exports.Set("readRData", Napi::Function::New(env, ReadRData));
    exports.Set("readRDataAsync", Napi::Function::New(env, ReadRDataAsync));
    exports.Set("readRDataStream", Napi::Function::New(env, ReadRDataStream));
    exports.Set("getRDataMetadata", Napi::Function::New(env, GetRDataMetadata));
    exports.Set("readRds", Napi::Function::New(env, ReadRds));
    exports.Set("readRdsAsync", Napi::Function::New(env, ReadRdsAsync));
    exports.Set("readRdsStream", Napi::Function::New(env, ReadRdsStream));
    exports.Set("getRdsMetadata", Napi::Function::New(env, GetRdsMetadata));
    return exports;
}