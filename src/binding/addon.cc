#include <napi.h>

Napi::Object InitReadStat(Napi::Env env, Napi::Object exports);
Napi::Object InitRData(Napi::Env env, Napi::Object exports);

static Napi::Object InitAll(Napi::Env env, Napi::Object exports) {
    InitReadStat(env, exports);
    InitRData(env, exports);
    return exports;
}

NODE_API_MODULE(dataset_binding, InitAll)
