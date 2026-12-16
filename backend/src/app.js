import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { openapiSpec } from './docs/openapi.js';
import { createJsonStore } from './store/jsonStore.js';
import { createSupabaseStore } from './store/supabaseStore.js';
import { createApiRouter } from './routes/api.js';

// Saat development, frontend Vite boleh jalan di port apa pun di localhost.
const isLocalOrigin = (origin) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

function createCorsMiddleware() {
  const isProduction = process.env.NODE_ENV === 'production';
  // FRONTEND_URL untuk produksi; CORS_ORIGIN dipertahankan sebagai alias lama.
  const allowed = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return cors((req, callback) => {
    const origin = req.headers.origin;
    const selfOrigin = `${req.protocol}://${req.get('host')}`;
    const ok =
      !origin || // server-to-server / curl
      origin === selfOrigin || // halaman /api-docs di host backend sendiri
      allowed.includes(origin) ||
      (!isProduction && isLocalOrigin(origin));
    // origin:false hanya menghapus header CORS (browser memblokir), bukan error 500.
    callback(null, { origin: ok });
  });
}

export function createApp(options = {}) {
  const app = express();
  // Render/Vercel meneruskan X-Forwarded-For; tanpa ini req.ip selalu IP proxy
  // sehingga rate limit PIN bisa memblokir semua pengguna sekaligus.
  app.set('trust proxy', 1);
  const hasSupabaseEnv = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const store = options.store || (hasSupabaseEnv ? createSupabaseStore() : createJsonStore(options.dbPath));

  // Swagger UI memakai script/style inline, jadi CSP dilonggarkan hanya di halaman dokumentasi.
  const helmetDefault = helmet();
  const helmetDocs = helmet({ contentSecurityPolicy: false });
  app.use((req, res, next) =>
    (req.path.startsWith('/api-docs') ? helmetDocs : helmetDefault)(req, res, next)
  );
  app.use(createCorsMiddleware());
  app.use(express.json({ limit: '1mb' }));

  // Pagar umum sebelum limiter PIN yang lebih ketat di routes/api.js.
  const apiLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: Number(process.env.RATE_LIMIT_MAX) || 120,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { status: 'fail', message: 'Terlalu banyak permintaan. Coba lagi beberapa menit lagi.' }
  });
  app.use('/api/v1', apiLimiter);

  app.use('/api/v1', createApiRouter(store));

  // Dokumentasi API publik (tanpa auth) agar mudah dicoba dari browser.
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapiSpec, {
    customSiteTitle: 'Widi Laundry Coin POS API'
  }));

  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ status: 'fail', message: 'Format JSON tidak valid' });
    }
    // PostgREST: kolom belum ada di database (schema cache) -> minta migrasi, bukan 500 buta.
    if (err?.code === 'PGRST204' || /schema cache/i.test(err?.message || '')) {
      console.error('BACKEND SCHEMA ERROR:', err);
      return res.status(503).json({
        status: 'error',
        message: `Skema database belum lengkap (${err.message}). Jalankan migrasi SQL terbaru di Supabase.`
      });
    }
    console.error('BACKEND ERROR:', err);
    return res.status(500).json({ status: 'error', message: 'Terjadi kesalahan pada server' });
  });

  return app;
}
