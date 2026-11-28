# Backend — FS

Node.js + Express + Joi. Base path `/api/v1`. Penyimpanan: file JSON (prototype) → PostgreSQL Neon (deploy).

```bash
npm install
cp .env.example .env   # PORT, DATABASE_URL, AI_SERVICE_URL, OWNER_PIN, GEMINI_API_KEY (opsional)
npm run dev
```

Aturan bisnis inti: `jumlah_mesin = ceil(berat_kg / 8)`; total dihitung dari katalog, bukan dari input klien.
Jika `ai-service` mati, endpoint order tetap harus jalan.
