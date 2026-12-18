/**
 * Spesifikasi OpenAPI 3.0 untuk REST API Widi Laundry Coin POS.
 * Ditulis sebagai objek statis (bukan anotasi JSDoc) agar satu sumber mudah dijaga
 * sinkron dengan docs/API_CONTRACT.md.
 */

const errorContent = {
  'application/json': {
    schema: { $ref: '#/components/schemas/Error' },
    example: { status: 'fail', message: 'Berat wajib diisi dan lebih dari 0' }
  }
};

const json = (schema, example) => ({
  'application/json': {
    schema,
    ...(example ? { example } : {})
  }
});

const success = (schema, example) => ({
  description: 'Berhasil',
  content: json(schema, example)
});

export const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Widi Laundry Coin POS API',
    version: '1.0.0',
    description: [
      'REST API untuk aplikasi kasir & owner Widi Laundry Coin Gatsu.',
      '',
      '**Autentikasi:** saat backend memakai Supabase, semua rute selain `/health` dan `/invoices/{token}` wajib menyertakan header `Authorization: Bearer <access_token Supabase>`.',
      'Login dilakukan di frontend melalui Supabase Auth; backend tidak menyediakan endpoint login.',
      'Klik tombol **Authorize** di kanan atas lalu tempel access token untuk mencoba endpoint dari halaman ini.',
      '',
      'Jika `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` kosong (mode JSON store lokal), autentikasi dilewati.'
    ].join('\n')
  },
  servers: [{ url: '/api/v1', description: 'Base path API' }],
  tags: [
    { name: 'Health', description: 'Status layanan' },
    { name: 'Customers', description: 'Data pelanggan' },
    { name: 'Services', description: 'Katalog layanan & tarif' },
    { name: 'Orders', description: 'Transaksi cucian' },
    { name: 'Invoice', description: 'Nota publik' },
    { name: 'Reports', description: 'Laporan omzet & ekspor CSV (khusus Owner)' },
    { name: 'Settings', description: 'Pengaturan toko, karyawan, dan PIN Owner' },
    { name: 'Assistant', description: 'Asisten AI (proxy ke ai-service)' }
  ],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Access token dari sesi Supabase (frontend: local storage `sb-<project>-auth-token`).'
      }
    },
    schemas: {
      Error: {
        type: 'object',
        required: ['status', 'message'],
        properties: {
          status: { type: 'string', enum: ['fail', 'error'] },
          message: { type: 'string', example: 'PIN owner salah' }
        }
      },
      Customer: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'PLG-0001' },
          name: { type: 'string', example: 'Sari Wulandari' },
          phone: { type: 'string', nullable: true, example: '081234560001' },
          segment: { type: 'string', enum: ['Keluarga pasien', 'Ibu rumah tangga', 'Anak kos'] },
          consent: { type: 'boolean', example: true },
          created_at: { type: 'string', format: 'date-time', example: '2026-12-09T12:09:26.251Z' }
        }
      },
      CustomerInput: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', maxLength: 80, example: 'Sari Wulandari' },
          phone: { type: 'string', maxLength: 25, example: '081234560001' },
          segment: {
            type: 'string',
            enum: ['Keluarga pasien', 'Ibu rumah tangga', 'Anak kos'],
            default: 'Keluarga pasien'
          },
          consent: { type: 'boolean', default: false, description: 'Wajib true bila nomor WhatsApp diisi.' }
        }
      },
      Service: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'cuci-kering-turunin' },
          name: { type: 'string', example: 'Cuci + Kering + Turunin' },
          price: { type: 'integer', example: 25000 },
          coins_per_machine: { type: 'integer', example: 2 },
          mode: { type: 'string', enum: ['self_service', 'jasa_petugas'] },
          duration_min: { type: 'integer', example: 90 },
          description: { type: 'string', example: '2 koin + jasa petugas pindah/turunin (+Rp5.000/mesin)' }
        }
      },
      OrderInput: {
        type: 'object',
        required: ['berat_kg'],
        description: 'Pilih salah satu: `service_id` atau `layanan` (nama layanan).',
        properties: {
          customer_id: { type: 'string', nullable: true, example: 'PLG-0001' },
          customer_name: { type: 'string', maxLength: 80, default: 'Pelanggan Walk-in', example: 'Sari Wulandari' },
          customer_phone: { type: 'string', maxLength: 25, example: '081234560001' },
          customer_segment: {
            type: 'string',
            enum: ['Keluarga pasien', 'Ibu rumah tangga', 'Anak kos'],
            description: 'Opsional. Jika kosong, gunakan segmen pelanggan yang sudah tersimpan.'
          },
          consent: { type: 'boolean', default: false },
          berat_kg: { type: 'number', exclusiveMinimum: 0, maximum: 100, example: 9 },
          service_id: { type: 'string', example: 'cuci-kering-turunin' },
          layanan: { type: 'string', example: 'Cuci + Kering + Turunin' },
          sabun: { type: 'boolean', default: false },
          pelembut: { type: 'boolean', default: false },
          sabun_qty: { type: 'integer', minimum: 0, description: 'Jumlah sachet sabun. Jika dikirim, menggantikan `sabun`.' },
          pelembut_qty: { type: 'integer', minimum: 0, description: 'Jumlah sachet pelembut. Jika dikirim, menggantikan `pelembut`.' },
          jasa_turunin: { type: 'boolean', default: false, description: 'Tambahkan jasa Turunin untuk `cuci` atau `kering`.' },
          metode_bayar: { type: 'string', enum: ['Tunai', 'QRIS', 'Bayar nanti'], default: 'Tunai' },
          sterile_confirmed: { type: 'boolean', default: true },
          kasir_name: { type: 'string', maxLength: 40, default: 'Dewi' },
          staff_id: { type: 'string', nullable: true, example: 'STF-01' },
          staff_name: { type: 'string', nullable: true, example: 'Dewi' },
          staff_code: { type: 'string', nullable: true, example: 'STF-01' }
        }
      },
      Order: {
        type: 'object',
        additionalProperties: true,
        properties: {
          id: { type: 'string', format: 'uuid' },
          no_order: { type: 'string', example: 'WLG-20261204-001' },
          invoice_token: { type: 'string', example: 'a1b2c3d4e5f60708' },
          created_at: { type: 'string', format: 'date-time' },
          estimated_ready_at: { type: 'string', format: 'date-time' },
          customer_name: { type: 'string', example: 'Sari Wulandari' },
          berat_kg: { type: 'number', example: 9 },
          layanan: { type: 'string', example: 'Cuci + Kering + Turunin' },
          jumlah_mesin: { type: 'integer', example: 2 },
          jumlah_koin: { type: 'integer', example: 4 },
          sabun_qty: { type: 'integer', nullable: true, example: 2 },
          pelembut_qty: { type: 'integer', nullable: true, example: 0 },
          total: { type: 'integer', example: 50000 },
          metode_bayar: { type: 'string', enum: ['Tunai', 'QRIS', 'Bayar nanti'] },
          payment_status: { type: 'string', enum: ['Lunas', 'Belum bayar'] },
          status: {
            type: 'string',
            enum: ['Diterima', 'Dicuci', 'Dikeringkan', 'Dilipat', 'Siap diambil', 'Sudah diambil']
          },
          machine_numbers: { type: 'array', items: { type: 'integer' }, example: [1, 2] }
        }
      },
      Settings: {
        type: 'object',
        description: 'PIN Owner tidak pernah dikirim pada respons ini.',
        properties: {
          store: {
            type: 'object',
            properties: {
              name: { type: 'string', example: 'Widi Laundry Coin Gatsu' },
              shortName: { type: 'string', example: 'Widi Laundry' },
              address: { type: 'string', example: 'Jl. Gatot Subroto, Denpasar' },
              whatsapp: { type: 'string', example: '0812-0000-0000' },
              terms: { type: 'string' }
            }
          },
          capacityKg: { type: 'integer', example: 8 },
          coinValue: { type: 'integer', example: 10000 },
          addons: {
            type: 'object',
            properties: { sabun: { type: 'integer', example: 2000 }, pelembut: { type: 'integer', example: 2000 } }
          },
          hours: {
            type: 'object',
            properties: {
              open: { type: 'integer', example: 7 },
              close: { type: 'integer', example: 21 },
              closedDates: { type: 'array', items: { type: 'string' }, example: ['2026-03-19'] }
            }
          },
          machines: {
            type: 'object',
            properties: { washerCount: { type: 'integer', example: 6 }, dryerCount: { type: 'integer', example: 6 } }
          },
          storageLimitDays: { type: 'integer', example: 7 },
          services: { type: 'array', items: { $ref: '#/components/schemas/Service' } },
          staff: { type: 'array', items: { $ref: '#/components/schemas/Staff' } }
        }
      },
      Staff: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'STF-01' },
          name: { type: 'string', example: 'Dewi' },
          role: { type: 'string', enum: ['Kasir', 'Petugas', 'Owner'], example: 'Kasir' }
        }
      },
      ReportSummary: {
        type: 'object',
        properties: {
          totalOrders: { type: 'integer', example: 12 },
          totalRevenue: { type: 'integer', example: 320000 },
          paidRevenue: { type: 'integer', example: 300000 },
          totalWeightKg: { type: 'number', example: 54.5 },
          avgOrderValue: { type: 'integer', example: 26667 },
          dailySeries: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                date: { type: 'string', format: 'date' },
                revenue: { type: 'integer' },
                orders: { type: 'integer' }
              }
            }
          },
          topServices: {
            type: 'array',
            items: {
              type: 'object',
              properties: { name: { type: 'string' }, revenue: { type: 'integer' }, count: { type: 'integer' } }
            }
          },
          paymentBreakdown: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                method: { type: 'string', example: 'QRIS' },
                count: { type: 'integer' },
                percentage: { type: 'integer' }
              }
            }
          },
          recentOrders: { type: 'array', items: { $ref: '#/components/schemas/Order' } }
        }
      },
      AssistantInput: {
        type: 'object',
        required: ['message'],
        properties: { message: { type: 'string', maxLength: 500, example: 'Berapa omzet hari ini?' } }
      }
    },
    responses: {
      BadRequest: {
        description: 'Validasi gagal',
        content: errorContent
      },
      Unauthorized: {
        description: 'Token tidak ada, tidak valid, atau sudah berakhir',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
            example: { status: 'fail', message: 'Token autentikasi tidak ditemukan' }
          }
        }
      },
      Forbidden: {
        description: 'PIN Owner salah, bukan akun Owner, atau email tidak sesuai sesi',
        content: errorContent
      },
      NotFound: {
        description: 'Data tidak ditemukan',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
            example: { status: 'fail', message: 'Order tidak ditemukan' }
          }
        }
      },
      TooManyRequests: {
        description: 'Terlalu banyak percobaan PIN yang salah',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
            example: { status: 'fail', message: 'Terlalu banyak percobaan PIN. Coba lagi dalam 10 menit.' }
          }
        }
      }
    }
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Cek kesehatan backend',
        security: [],
        responses: {
          200: success(
            { type: 'object', properties: { status: { type: 'string' }, timestamp: { type: 'string', format: 'date-time' } } },
            { status: 'ok', timestamp: '2026-12-15T03:00:00.000Z' }
          )
        }
      }
    },

    '/customers': {
      get: {
        tags: ['Customers'],
        summary: 'Cari pelanggan',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Cari nama, nomor WhatsApp, atau ID' }
        ],
        responses: {
          200: success({
            type: 'object',
            properties: {
              status: { type: 'string', example: 'success' },
              data: { type: 'array', items: { $ref: '#/components/schemas/Customer' } }
            }
          }),
          401: { $ref: '#/components/responses/Unauthorized' }
        }
      },
      post: {
        tags: ['Customers'],
        summary: 'Tambah pelanggan',
        description: 'Nomor WhatsApp hanya disimpan bila `consent=true`. Nomor duplikat -> `409`.',
        requestBody: {
          required: true,
          content: json(
            { $ref: '#/components/schemas/CustomerInput' },
            { name: 'Sari Wulandari', phone: '081234560001', segment: 'Ibu rumah tangga', consent: true }
          )
        },
        responses: {
          201: success({
            type: 'object',
            properties: { status: { type: 'string' }, data: { $ref: '#/components/schemas/Customer' } }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          409: {
            description: 'Nomor WhatsApp sudah terdaftar',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Error' },
                example: {
                  status: 'fail',
                  message: 'Nomor WhatsApp ini sudah terdaftar di daftar pelanggan.'
                }
              }
            }
          }
        }
      }
    },

    '/customers/{id}': {
      put: {
        tags: ['Customers'],
        summary: 'Ubah pelanggan',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'PLG-0001' }],
        requestBody: {
          required: true,
          content: json(
            { $ref: '#/components/schemas/CustomerInput' },
            { name: 'Sari Wulandari', phone: '081234560009', segment: 'Keluarga pasien', consent: true }
          )
        },
        responses: {
          200: success({
            type: 'object',
            properties: { status: { type: 'string' }, data: { $ref: '#/components/schemas/Customer' } }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { description: 'Nomor dipakai pelanggan lain' }
        }
      },
      delete: {
        tags: ['Customers'],
        summary: 'Hapus pelanggan',
        description: 'Nota lama tetap ada dengan `customer_id: null`.',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'PLG-0001' }],
        responses: {
          200: success({
            type: 'object',
            properties: {
              status: { type: 'string' },
              data: { type: 'object', properties: { id: { type: 'string' } } }
            }
          }),
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' }
        }
      }
    },

    '/services': {
      get: {
        tags: ['Services'],
        summary: 'Katalog layanan & konfigurasi toko',
        responses: {
          200: success({
            type: 'object',
            properties: {
              status: { type: 'string', example: 'success' },
              data: {
                type: 'object',
                properties: {
                  services: { type: 'array', items: { $ref: '#/components/schemas/Service' } },
                  capacityKg: { type: 'integer', example: 8 },
                  coinValue: { type: 'integer', example: 10000 },
                  addons: { type: 'object' },
                  turuninFee: { type: 'integer', description: 'Biaya tambahan jasa Turunin per mesin.', example: 5000 },
                  hours: { type: 'object' },
                  machines: { type: 'object' },
                  storageLimitDays: { type: 'integer' },
                  paymentMethods: { type: 'array', items: { type: 'string' } },
                  segments: { type: 'array', items: { type: 'string' } },
                  store: { type: 'object' }
                }
              }
            }
          }),
          401: { $ref: '#/components/responses/Unauthorized' }
        }
      }
    },

    '/orders': {
      get: {
        tags: ['Orders'],
        summary: 'Daftar order + status mesin',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string' }, description: 'Status, `Aktif`, `Perlu perhatian`, atau `Semua`' },
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Cari nomor order atau nama pelanggan' },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date' }, example: '2026-12-01' },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date' }, example: '2026-12-31' }
        ],
        responses: {
          200: success({
            type: 'object',
            properties: {
              status: { type: 'string' },
              data: { type: 'array', items: { $ref: '#/components/schemas/Order' } },
              meta: {
                type: 'object',
                properties: {
                  total: { type: 'integer' },
                  machines: {
                    type: 'object',
                    properties: {
                      washerTotal: { type: 'integer' },
                      dryerTotal: { type: 'integer' },
                      washerBusy: { type: 'integer' },
                      dryerBusy: { type: 'integer' }
                    }
                  }
                }
              }
            }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' }
        }
      },
      post: {
        tags: ['Orders'],
        summary: 'Buat order baru',
        description: 'Server menghitung jumlah mesin/koin dan total dari tarif tersimpan.',
        requestBody: {
          required: true,
          content: json(
            { $ref: '#/components/schemas/OrderInput' },
            {
              customer_id: null,
              customer_name: 'Sari Wulandari',
              customer_phone: '081234560001',
              customer_segment: 'Ibu rumah tangga',
              consent: true,
              berat_kg: 9,
              service_id: 'cuci-kering-turunin',
              sabun: false,
              pelembut: false,
              metode_bayar: 'QRIS',
              sterile_confirmed: true,
              kasir_name: 'Dewi',
              staff_id: 'STF-01',
              staff_name: 'Dewi',
              staff_code: 'STF-01'
            }
          )
        },
        responses: {
          201: success({
            type: 'object',
            properties: { status: { type: 'string' }, data: { $ref: '#/components/schemas/Order' } }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' }
        }
      }
    },

    '/orders/{id}': {
      get: {
        tags: ['Orders'],
        summary: 'Detail order',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'ID atau nomor order' }],
        responses: {
          200: success({
            type: 'object',
            properties: { status: { type: 'string' }, data: { $ref: '#/components/schemas/Order' } }
          }),
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' }
        }
      }
    },

    '/orders/{id}/status': {
      patch: {
        tags: ['Orders'],
        summary: 'Ubah status cucian',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: json(
            {
              type: 'object',
              required: ['status'],
              properties: {
                status: {
                  type: 'string',
                  enum: ['Diterima', 'Dicuci', 'Dikeringkan', 'Dilipat', 'Siap diambil', 'Sudah diambil']
                },
                note: { type: 'string', maxLength: 200 }
              }
            },
            { status: 'Siap diambil', note: 'Cucian selesai dilipat' }
          )
        },
        responses: {
          200: success({
            type: 'object',
            properties: { status: { type: 'string' }, data: { $ref: '#/components/schemas/Order' } }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' }
        }
      }
    },

    '/orders/{id}/payment': {
      post: {
        tags: ['Orders'],
        summary: 'Konfirmasi pembayaran',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: json(
            {
              type: 'object',
              required: ['metode_bayar'],
              properties: { metode_bayar: { type: 'string', enum: ['Tunai', 'QRIS'] } }
            },
            { metode_bayar: 'QRIS' }
          )
        },
        responses: {
          200: success({
            type: 'object',
            properties: { status: { type: 'string' }, data: { $ref: '#/components/schemas/Order' } }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' }
        }
      }
    },

    '/invoices/{token}': {
      get: {
        tags: ['Invoice'],
        summary: 'Nota publik (tanpa nomor kontak)',
        security: [],
        parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' }, example: 'a1b2c3d4e5f60708' }],
        responses: {
          200: success({
            type: 'object',
            properties: {
              status: { type: 'string' },
              data: {
                type: 'object',
                properties: {
                  invoice: { $ref: '#/components/schemas/Order' },
                  store: { type: 'object' }
                }
              }
            }
          }),
          404: { $ref: '#/components/responses/NotFound' }
        }
      }
    },

    '/reports': {
      get: {
        tags: ['Reports'],
        summary: 'Ringkasan omzet & transaksi',
        description: 'Hanya akun Owner (saat autentikasi Supabase aktif).',
        parameters: [
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date' }, example: '2026-12-01' },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date' }, example: '2026-12-31' }
        ],
        responses: {
          200: success({
            type: 'object',
            properties: { status: { type: 'string' }, data: { $ref: '#/components/schemas/ReportSummary' } }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' }
        }
      }
    },

    '/reports/export': {
      get: {
        tags: ['Reports'],
        summary: 'Ekspor CSV',
        description: 'Hanya akun Owner (saat autentikasi Supabase aktif).',
        parameters: [
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } }
        ],
        responses: {
          200: {
            description: 'File CSV',
            content: {
              'text/csv': { schema: { type: 'string' }, example: 'no_order,tanggal,pelanggan,...' }
            }
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' }
        }
      }
    },

    '/settings': {
      get: {
        tags: ['Settings'],
        summary: 'Ambil pengaturan toko + daftar karyawan',
        responses: {
          200: success({
            type: 'object',
            properties: { status: { type: 'string' }, data: { $ref: '#/components/schemas/Settings' } }
          }),
          401: { $ref: '#/components/responses/Unauthorized' }
        }
      }
    },

    '/settings/staff': {
      post: {
        tags: ['Settings'],
        summary: 'Tambah karyawan',
        requestBody: {
          required: true,
          content: json(
            {
              type: 'object',
              required: ['pin', 'name'],
              properties: {
                pin: { type: 'string', pattern: '^\\d{6}$', example: '123456' },
                name: { type: 'string', maxLength: 60, example: 'Raka' },
                role: { type: 'string', enum: ['Kasir', 'Petugas', 'Owner'], default: 'Kasir' }
              }
            },
            { pin: '123456', name: 'Raka', role: 'Kasir' }
          )
        },
        responses: {
          201: success({
            type: 'object',
            properties: { status: { type: 'string' }, data: { $ref: '#/components/schemas/Staff' } }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          429: { $ref: '#/components/responses/TooManyRequests' }
        }
      }
    },

    '/settings/staff/{id}': {
      delete: {
        tags: ['Settings'],
        summary: 'Hapus karyawan',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'STF-02' }],
        requestBody: {
          required: true,
          content: json(
            { type: 'object', required: ['pin'], properties: { pin: { type: 'string', pattern: '^\\d{6}$' } } },
            { pin: '123456' }
          )
        },
        responses: {
          200: success({
            type: 'object',
            properties: {
              status: { type: 'string' },
              data: {
                type: 'object',
                properties: { id: { type: 'string' }, name: { type: 'string' } }
              }
            }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/TooManyRequests' }
        }
      }
    },

    '/settings/services': {
      put: {
        tags: ['Settings'],
        summary: 'Ubah harga layanan / profil toko',
        requestBody: {
          required: true,
          content: json(
            {
              type: 'object',
              required: ['pin'],
              properties: {
                pin: { type: 'string', pattern: '^\\d{6}$', example: '123456' },
                services: {
                  type: 'array',
                  items: {
                    type: 'object',
                    required: ['id', 'price'],
                    properties: {
                      id: { type: 'string', example: 'cuci' },
                      price: { type: 'integer', minimum: 1000, example: 12000 }
                    }
                  }
                },
                addons: {
                  type: 'object',
                  properties: { sabun: { type: 'integer', minimum: 0 }, pelembut: { type: 'integer', minimum: 0 } }
                },
                store: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    shortName: { type: 'string' },
                    address: { type: 'string' },
                    whatsapp: { type: 'string' },
                    terms: { type: 'string' }
                  }
                }
              }
            },
            { pin: '123456', services: [{ id: 'cuci', price: 12000 }] }
          )
        },
        responses: {
          200: success({
            type: 'object',
            properties: { status: { type: 'string' }, data: { $ref: '#/components/schemas/Settings' } }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          429: { $ref: '#/components/responses/TooManyRequests' }
        }
      }
    },

    '/settings/pin': {
      put: {
        tags: ['Settings'],
        summary: 'Ganti PIN Owner (verifikasi PIN lama)',
        requestBody: {
          required: true,
          content: json(
            {
              type: 'object',
              required: ['oldPin', 'newPin'],
              properties: {
                oldPin: { type: 'string', pattern: '^\\d{6}$', example: '123456' },
                newPin: { type: 'string', pattern: '^\\d{6}$', example: '654321' }
              }
            },
            { oldPin: '123456', newPin: '654321' }
          )
        },
        responses: {
          200: success({
            type: 'object',
            properties: {
              status: { type: 'string' },
              data: { type: 'object', properties: { message: { type: 'string' } } }
            }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: {
            description: 'PIN lama salah',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Error' },
                example: { status: 'fail', message: 'PIN lama salah.' }
              }
            }
          },
          429: { $ref: '#/components/responses/TooManyRequests' }
        }
      }
    },

    '/settings/verify-pin': {
      post: {
        tags: ['Settings'],
        summary: 'Verifikasi PIN Owner aktif',
        requestBody: {
          required: true,
          content: json(
            {
              type: 'object',
              required: ['pin'],
              properties: { pin: { type: 'string', pattern: '^\\d{6}$', example: '654321' } }
            },
            { pin: '654321' }
          )
        },
        responses: {
          200: success(
            {
              type: 'object',
              properties: {
                status: { type: 'string' },
                data: { type: 'object', properties: { valid: { type: 'boolean', example: true } } }
              }
            },
            { status: 'success', data: { valid: true } }
          ),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          429: { $ref: '#/components/responses/TooManyRequests' }
        }
      }
    },

    '/settings/reset-pin': {
      post: {
        tags: ['Settings'],
        summary: 'Setel ulang PIN Owner dengan kata sandi akun Owner',
        description:
          'Hanya untuk akun Owner yang sedang login. `email` harus sama dengan email sesi; verifikasi kata sandi dilakukan ke Supabase Auth.',
        requestBody: {
          required: true,
          content: json(
            {
              type: 'object',
              required: ['email', 'password', 'newPin'],
              properties: {
                email: { type: 'string', format: 'email', example: 'owner@widilaundry.com' },
                password: { type: 'string', example: 'rahasia' },
                newPin: { type: 'string', pattern: '^\\d{6}$', example: '654321' }
              }
            },
            { email: 'owner@widilaundry.com', password: 'rahasia', newPin: '654321' }
          )
        },
        responses: {
          200: success({
            type: 'object',
            properties: {
              status: { type: 'string' },
              data: { type: 'object', properties: { message: { type: 'string' } } }
            }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          503: { description: 'SUPABASE_URL / SUPABASE_ANON_KEY belum dikonfigurasi' }
        }
      }
    },

    '/assistant': {
      post: {
        tags: ['Assistant'],
        summary: 'Tanya asisten AI',
        description:
          'Backend meneruskan pertanyaan ke ai-service. Ringkasan data toko tersedia untuk Owner. Jika AI mati, backend memakai jawaban lokal.',
        requestBody: {
          required: true,
          content: json({ $ref: '#/components/schemas/AssistantInput' }, { message: 'Berapa tarif cuci dan jam buka?' })
        },
        responses: {
          200: success({
            type: 'object',
            properties: {
              status: { type: 'string' },
              data: {
                type: 'object',
                properties: {
                  reply: { type: 'string' },
                  intent: { type: 'string', example: 'harga_layanan' },
                  ai_online: { type: 'boolean', example: true },
                  in_domain: { type: 'boolean' },
                  confidence: { type: 'number' },
                  source: { type: 'string', example: 'tfidf' }
                }
              }
            }
          }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' }
        }
      }
    },

    '/assistant/sentiment': {
      post: {
        tags: ['Assistant'],
        summary: 'Analisis sentimen ulasan laundry (Owner)',
        requestBody: {
          required: true,
          content: json({ $ref: '#/components/schemas/AssistantInput' }, { message: 'Cucian bersih dan wangi.' })
        },
        responses: {
          200: success({ type: 'object', properties: { status: { type: 'string' }, data: {
            type: 'object', properties: { sentiment: { type: 'string', enum: ['positif', 'negatif'] }, confidence: { type: 'number' } }
          } } }),
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          503: { description: 'Model sentimen tidak tersedia' }
        }
      }
    },

    '/reports/dashboard-health': {
      get: {
        tags: ['Reports'],
        summary: 'Periksa ketersediaan dashboard Streamlit (Owner)',
        responses: {
          200: success({ type: 'object', properties: { status: { type: 'string' }, data: {
            type: 'object', properties: { available: { type: 'boolean' } }
          } } }),
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' }
        }
      }
    },

    '/assistant/ask': {
      post: {
        tags: ['Assistant'],
        summary: 'Alias dari POST /assistant',
        requestBody: {
          required: true,
          content: json({ $ref: '#/components/schemas/AssistantInput' }, { message: 'Berapa omzet hari ini?' })
        },
        responses: {
          200: { description: 'Sama dengan POST /assistant' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' }
        }
      }
    },

    '/invoices/{token}/review': {
      post: {
        tags: ['Orders'],
        summary: 'Kirim ulasan pelanggan dari tautan invoice publik (tanpa login)',
        security: [],
        parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: json(
            { type: 'object', required: ['review'], properties: { review: { type: 'string', minLength: 3, maxLength: 500 } } },
            { review: 'Cucian bersih, wangi, dan selesai tepat waktu.' }
          )
        },
        responses: {
          201: { description: 'Ulasan tersimpan dan dianalisis sentimennya bila layanan AI aktif' },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { description: 'Ulasan untuk nota ini sudah pernah dikirim' }
        }
      }
    },

    '/reviews': {
      get: {
        tags: ['Reports'],
        summary: 'Rangkuman dan daftar ulasan pelanggan (Owner)',
        responses: {
          200: { description: 'Ringkasan jumlah positif/negatif/belum dibalas beserta daftar ulasan' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' }
        }
      }
    },

    '/reviews/{id}/reply': {
      post: {
        tags: ['Reports'],
        summary: 'Simpan atau ubah balasan Owner untuk ulasan pelanggan',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: json(
            { type: 'object', required: ['reply'], properties: { reply: { type: 'string', minLength: 1, maxLength: 500 } } },
            { reply: 'Terima kasih banyak sudah mencuci di Widi Laundry Coin!' }
          )
        },
        responses: {
          200: { description: 'Balasan tersimpan' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' }
        }
      }
    }
  }
};
