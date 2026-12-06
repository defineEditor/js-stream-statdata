{
  "variables": {
    "target_platform%": "<!(node scripts/gyp.mjs target-platform)",
    "node_import_lib%": "<!(node scripts/gyp.mjs node-lib)",
    "iconv_include_dir%": "<!(node scripts/gyp.mjs iconv-include)",
    "iconv_lib_path%": "<!(node scripts/gyp.mjs iconv-lib)",
    "iconv_extra_lib_path%": "<!(node scripts/gyp.mjs iconv-extra-lib)",
    "iconv_x64_lib%": "<!(node scripts/gyp.mjs iconv-x64)",
    "iconv_ia32_lib%": "<!(node scripts/gyp.mjs iconv-ia32)"
  },
  "targets": [
    {
      "target_name": "readstat_lib",
      "type": "static_library",
      "sources": [
        "src/binding/ReadStat/src/readstat_bits.c",
        "src/binding/ReadStat/src/readstat_convert.c",
        "src/binding/ReadStat/src/readstat_error.c",
        "src/binding/ReadStat/src/readstat_io_unistd.c",
        "src/binding/ReadStat/src/readstat_malloc.c",
        "src/binding/ReadStat/src/readstat_metadata.c",
        "src/binding/ReadStat/src/readstat_parser.c",
        "src/binding/ReadStat/src/readstat_value.c",
        "src/binding/ReadStat/src/readstat_variable.c",
        "src/binding/ReadStat/src/readstat_writer.c",
        "src/binding/ReadStat/src/stata/readstat_dta.c",
        "src/binding/ReadStat/src/stata/readstat_dta_read.c",
        "src/binding/ReadStat/src/stata/readstat_dta_write.c",
        "src/binding/ReadStat/src/stata/readstat_dta_parse_timestamp.c",
        "src/binding/ReadStat/src/spss/readstat_por.c",
        "src/binding/ReadStat/src/spss/readstat_por_parse.c",
        "src/binding/ReadStat/src/spss/readstat_por_read.c",
        "src/binding/ReadStat/src/spss/readstat_por_write.c",
        "src/binding/ReadStat/src/spss/readstat_sav.c",
        "src/binding/ReadStat/src/spss/readstat_sav_compress.c",
        "src/binding/ReadStat/src/spss/readstat_sav_parse.c",
        "src/binding/ReadStat/src/spss/readstat_sav_parse_mr_name.c",
        "src/binding/ReadStat/src/spss/readstat_sav_parse_timestamp.c",
        "src/binding/ReadStat/src/spss/readstat_sav_read.c",
        "src/binding/ReadStat/src/spss/readstat_sav_write.c",
        "src/binding/ReadStat/src/spss/readstat_spss.c",
        "src/binding/ReadStat/src/spss/readstat_spss_parse.c",
        "src/binding/ReadStat/src/spss/readstat_zsav_compress.c",
        "src/binding/ReadStat/src/spss/readstat_zsav_read.c",
        "src/binding/ReadStat/src/spss/readstat_zsav_write.c",
        "src/binding/ReadStat/src/sas/ieee.c",
        "src/binding/ReadStat/src/sas/readstat_sas.c",
        "src/binding/ReadStat/src/sas/readstat_sas7bcat_read.c",
        "src/binding/ReadStat/src/sas/readstat_sas7bcat_write.c",
        "src/binding/ReadStat/src/sas/readstat_sas7bdat_read.c",
        "src/binding/ReadStat/src/sas/readstat_sas7bdat_write.c",
        "src/binding/ReadStat/src/sas/readstat_sas_rle.c",
        "src/binding/ReadStat/src/sas/readstat_xport.c",
        "src/binding/ReadStat/src/sas/readstat_xport_parse_format.c",
        "src/binding/ReadStat/src/sas/readstat_xport_read.c",
        "src/binding/ReadStat/src/sas/readstat_xport_write.c"
      ],
      "include_dirs": [
        "src/binding/ReadStat/src"
      ],
      "cflags!": ["-fno-exceptions"],
      "defines": ["HAVE_ZLIB=1"],
      "conditions": [
        ["target_platform=='win32'", {
          "include_dirs": [
            "<(iconv_include_dir)"
          ],
          "cflags!": [
            "-fno-exceptions",
            "-pthread"
          ],
          "defines": [
            "LIBICONV_STATIC"
          ]
        }]
      ]
    },
    {
      "target_name": "librdata_lib",
      "type": "static_library",
      "sources": [
        "src/binding/librdata/src/CKHashTable.c",
        "src/binding/librdata/src/rdata_bits.c",
        "src/binding/librdata/src/rdata_error.c",
        "src/binding/librdata/src/rdata_io_unistd.c",
        "src/binding/librdata/src/rdata_parser.c",
        "src/binding/librdata/src/rdata_read.c",
        "src/binding/librdata/src/rdata_write.c"
      ],
      "include_dirs": [
        "src/binding/librdata/src"
      ],
      "cflags!": ["-fno-exceptions"],
      "conditions": [
        ["target_platform=='darwin'", {
          "defines": [
            "HAVE_APPLE_COMPRESSION=1",
            "HAVE_BZIP2=1",
            "HAVE_LZMA=0",
            "HAVE_ZLIB=1"
          ]
        }],
        ["target_platform!='win32' and target_platform!='darwin'", {
          "defines": [
            "HAVE_APPLE_COMPRESSION=0",
            "HAVE_BZIP2=1",
            "HAVE_LZMA=1",
            "HAVE_ZLIB=1"
          ]
        }],
        ["OS=='win'", {
          "include_dirs": [
            "src/binding/msvc-compat"
          ]
        }],
        ["target_platform=='win32'", {
          "include_dirs": [
            "<(iconv_include_dir)"
          ],
          "cflags!": [
            "-fno-exceptions",
            "-pthread"
          ],
          "defines": [
            "HAVE_APPLE_COMPRESSION=0",
            "HAVE_BZIP2=0",
            "HAVE_LZMA=0",
            "HAVE_ZLIB=0",
            "LIBICONV_STATIC"
          ]
        }]
      ]
    },
    {
      "target_name": "dataset_binding",
      "sources": [
        "src/binding/addon.cc",
        "src/binding/readstat_binding.cc",
        "src/binding/librdata_bindings.cc"
      ],
      "include_dirs": [
        "<!@(node -p \"require('node-addon-api').include\")",
        "src/binding/ReadStat/src",
        "src/binding/librdata/src"
      ],
      "dependencies": [
        "<!(node -p \"require('node-addon-api').gyp\")",
        "readstat_lib",
        "librdata_lib"
      ],
      "cflags!": ["-fno-exceptions"],
      "cflags_cc!": ["-fno-exceptions"],
      "defines": ["NAPI_DISABLE_CPP_EXCEPTIONS"],
      "conditions": [
        ["target_platform!='win32' and target_platform!='darwin'", {
          "libraries": [
            "-lbz2",
            "-llzma",
            "-lz"
          ]
        }],
        ["target_platform=='win32'", {
          "sources": [
            "src/binding/win_delay_load_hook_mingw.cc"
          ],
          "include_dirs": [
            "<(iconv_include_dir)"
          ],
          "cflags!": [
            "-fno-exceptions",
            "-pthread"
          ],
          "cflags_cc!": [
            "-fno-exceptions",
            "-pthread"
          ],
          "ldflags": [
            "-static-libgcc",
            "-static-libstdc++"
          ],
          "ldflags!": [
            "-rdynamic",
            "-pthread"
          ],
          "defines": [
            "LIBICONV_STATIC"
          ],
          "conditions": [
            ["node_import_lib!=''", {
              "link_settings": {
                "libraries": [
                  "<(node_import_lib)"
                ]
              }
            }],
            ["node_import_lib==''", {
              "link_settings": {
                "libraries": [
                  "<(node_lib_file)"
                ]
              }
            }],
            ["iconv_lib_path!=''", {
              "link_settings": {
                "libraries": [
                  "<(iconv_lib_path)"
                ]
              }
            }],
            ["iconv_extra_lib_path!=''", {
              "link_settings": {
                "libraries": [
                  "<(iconv_extra_lib_path)"
                ]
              }
            }],
            ["iconv_lib_path=='' and target_arch=='ia32'", {
              "link_settings": {
                "libraries": [
                  "<(iconv_ia32_lib)"
                ]
              }
            }],
            ["iconv_lib_path=='' and target_arch=='x64'", {
              "link_settings": {
                "libraries": [
                  "<(iconv_x64_lib)"
                ]
              }
            }]
          ],
          "msvs_settings": {
            "VCCLCompilerTool": {
              "ExceptionHandling": 1
            }
          }
        }],
        ["target_platform=='darwin'", {
          "link_settings": {
            "libraries": [
              "-lbz2",
              "-lcompression",
              "-liconv",
              "-lz"
            ]
          },
          "xcode_settings": {
            "GCC_ENABLE_CPP_EXCEPTIONS": "YES",
            "CLANG_CXX_LIBRARY": "libc++",
            "MACOSX_DEPLOYMENT_TARGET": "10.15"
          }
        }]
      ]
    }
  ]
}
