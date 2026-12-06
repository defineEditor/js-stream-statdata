#ifndef MSVC_COMPAT_UNISTD_H
#define MSVC_COMPAT_UNISTD_H

#ifdef _MSC_VER
#include <io.h>

#define open(...) _open(__VA_ARGS__)
#define close(fd) _close(fd)
#define read(fd, buf, count) _read((fd), (buf), (unsigned int)(count))

static __inline __int64 lseek64(int fd, __int64 offset, int origin) {
    return _lseeki64(fd, offset, origin);
}
#else
#include_next <unistd.h>
#endif

#endif
