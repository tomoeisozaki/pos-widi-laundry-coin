"""Server FastAPI asisten informasi Widi Laundry Coin.

Jalankan: uvicorn main:app --host 0.0.0.0 --port 8000
Model dibaca dari intent_model.joblib (buat dengan python train_and_eval.py).
Jawaban Gemini opsional: isi GEMINI_API_KEY di ai-service/.env.
"""

import hmac
import logging
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
import joblib
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import APIKeyHeader
from pydantic import BaseModel, StringConstraints
from typing import Annotated
from knowledge import load_knowledge
from retrieval import LaundryRetrieval

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
GEMINI_TIMEOUT_SECONDS = 6.0

# Layanan ini hanya dipanggil backend. Bila INTERNAL_AI_KEY diset, semua rute
# inferensi wajib membawa header X-Internal-Key yang sama. Swagger dan skema bisa dibuka untuk pengujian.
INTERNAL_AI_KEY = os.getenv("INTERNAL_AI_KEY", "").strip()
PUBLIC_PATHS = {"/health", "/docs", "/openapi.json"}
internal_key_header = APIKeyHeader(name="X-Internal-Key", auto_error=False)

# CORS tidak boleh "*": tidak ada halaman publik yang memanggil service ini.
AI_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("AI_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
] or [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8501",
    "http://127.0.0.1:8501",
]

logger = logging.getLogger("widi-ai")

app = FastAPI(title="Widi Laundry Coin AI Assistant")

app.add_middleware(
    CORSMiddleware,
    allow_origins=AI_ALLOWED_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Internal-Key"],
)


def internal_key_valid(provided: str | None) -> bool:
    if not INTERNAL_AI_KEY:
        return True
    return hmac.compare_digest(provided or "", INTERNAL_AI_KEY)


@app.middleware("http")
async def require_internal_key(request: Request, call_next):
    # Preflight CORS tidak membawa header kustom; /health tetap publik untuk health check.
    if request.method == "OPTIONS" or request.url.path in PUBLIC_PATHS:
        return await call_next(request)
    if not internal_key_valid(request.headers.get("x-internal-key")):
        return JSONResponse({"detail": "Kunci internal tidak valid"}, status_code=401)
    return await call_next(request)

artifact = joblib.load(BASE_DIR / "intent_model.joblib")
MODEL = artifact["model"]
sentiment_artifact = joblib.load(BASE_DIR / "sentiment_model.joblib")

INTENTS, KNOWLEDGE_BASE = load_knowledge(BASE_DIR)
RETRIEVAL = LaundryRetrieval(INTENTS, KNOWLEDGE_BASE, BASE_DIR / "data/train.csv")

KONFIRMASI_NOTE = (
    "Catatan: Informasi ini masih berupa asumsi tim dan belum dikonfirmasi resmi. "
    "Mohon pastikan kembali ke petugas/kasir Widi Laundry Coin."
)

LAUNDRY_KEYWORDS = {
    "laundry", "cuci", "kering", "koin", "mesin", "tarif", "harga",
    "biaya", "buka", "tutup", "jam", "alamat", "lokasi", "kg", "kilo",
    "sabun", "pelembut", "petugas", "selesai", "estimasi", "ambil", "order",
    "bayar", "pembayaran", "qris", "tunai", "menit", "pesan",
    "nota", "lacak", "struk", "status", "sop", "prosedur",
    "hari apa", "tanggal berapa", "jam berapa", "sekarang",
    "toko", "paket", "pengering", "turunin", "nitip", "titip", "nomor", "hp",
    "deterjen", "invoice", "puri bunda", "handuk", "libur", "nyepi", "promo",
    "potongan", "diskon", "langganan", "setrika", "disetrika", "karpet", "sepatu",
    "kiloan", "batal", "dibatalkan", "simpan", "diambil", "diwakilkan", "wakil",
    "uang", "pecahan", "kurang", "keluar", "nama",
}
CONFIDENCE_THRESHOLD = 0.28
LOCATION_CUES = ("alamat", "lokasi", "patokan", "di mana", "dimana", "arah", "rute", "maps")
PRICE_CUES = ("paket", "cuci", "kering", "laundry", "mesin", "tarif", "lipat", "turunin", "widi")
PAYMENT_CUES = ("metode bayar", "metode pembayaran", "cara bayar", "cara pembayaran")
SERVICE_TIME_CUES = (
    "laundry", "cuci", "kering", "mesin", "ambil", "selesai", "proses", "order",
    "buka", "tutup", "toko", "libur", "nyepi",
)
WITA = timezone(timedelta(hours=8), "WITA")
HARI_INDONESIA = ("Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu")
BULAN_INDONESIA = (
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
)

# Topik yang valid tetapi tidak dikenali model TF-IDF lama.
EXTRA_INTENT_KEYWORDS = {
    "lacak_nota": ("lacak", "status cucian", "tracking", "cek nota"),
    "sop_kasir": ("sop", "prosedur kasir", "tugas kasir", "alur kasir", "karyawan kasir", "petugas kasir"),
}

# Pertanyaan analitik dijawab dari store_context yang dikirim backend, bukan dari TF-IDF.
ANALYTICS_KEYWORDS = (
    "data pelanggan", "jumlah pelanggan", "nama pelanggan", "daftar pelanggan",
    "total pelanggan", "pelanggan terdaftar", "berapa pelanggan", "banyak pelanggan",
    "pelanggan kita", "pelanggan kami", "customer",
    "omzet", "pendapatan", "pemasukan", "penjualan",
    "transaksi", "laporan", "rekap", "ringkasan", "statistik", "keuangan",
    "karyawan", "staf", "staff", "jumlah kasir", "data kasir", "terlaris", "paling laris",
    "order aktif", "pesanan aktif", "sedang aktif", "belum bayar", "lunas",
    "jumlah order", "jumlah transaksi", "jumlah nota",
)

GREETING_PATTERN = re.compile(
    r"^(halo|hallo|hai+|hi|hey|helo|hello|pagi|siang|sore|malam|permisi|"
    r"assalamu'?alaikum|selamat (pagi|siang|sore|malam))\b"
    r"(?:[\s,]+(?:selamat\s+)?(?:pagi|siang|sore|malam))?",
    re.IGNORECASE,
)
ACKNOWLEDGMENT = r"(?:ok|oke|baik|mantap|sip|siap|makasih|terima\s*kasih|thanks|thank you)"
ACKNOWLEDGMENT_PATTERN = re.compile(rf"{ACKNOWLEDGMENT}(?:[\s,!.?]+{ACKNOWLEDGMENT})*(?:\s+(?:ya|kak|min))?")

STORE_CONTEXT = "\n".join(
    [
        "Nama toko: Widi Laundry Coin Gatsu.",
        "Alamat: Jl. Gatot Subroto, Denpasar (depan RS Puri Bunda).",
    ]
)

SYSTEM_INSTRUCTION = (
    "Kamu adalah asisten Widi Laundry Coin Gatsu untuk kasir dan owner. "
    "Jawab dalam Bahasa Indonesia yang ramah, natural, dan membantu (maksimal 120 kata; untuk laporan boleh sampai 180 kata). "
    "Langsung jawab ke inti pertanyaan: jangan mengawali balasan dengan sapaan seperti 'Halo', 'Hai', atau 'Tentu'. "
    "Gunakan daftar berstrip (-) bila merinci beberapa angka atau poin. "
    "Tulis teks biasa tanpa penanda markdown (jangan pakai **, ##, atau tabel). "
    "Kamu boleh menjawab info layanan sekaligus pertanyaan analitik toko: jumlah pelanggan, omzet, transaksi, "
    "status pembayaran, metode bayar, layanan terlaris, order aktif, dan ringkasan laporan keuangan/operasional. "
    "Gunakan HANYA data toko dan data aktual di bawah ini; jangan mengarang harga, jam, atau angka. "
    "Jika pertanyaan di luar topik laundry atau tidak terjawab oleh data, arahkan pengguna untuk bertanya ke kasir.\n\n"
    "Contoh gaya jawaban:\n"
    "Tanya: 8 kg muat? Jawab: Satu mesin menampung maksimal 8 kg cucian.\n"
    "Tanya: rekomendasi saham hari ini? Jawab: Maaf, saya hanya membantu info layanan Widi Laundry Coin Gatsu.\n\n"
    "DATA TOKO:\n" + STORE_CONTEXT
)

GREETING_ANSWER = (
    "Halo! Saya asisten Widi Laundry Coin Gatsu. Saya bisa membantu info tarif, jam buka, kapasitas mesin, "
    "metode bayar, cara lacak nota, dan SOP kasir. Untuk owner, saya juga bisa menjawab jumlah pelanggan, "
    "omzet hari ini/minggu ini/bulan ini, transaksi, layanan terlaris, order aktif, dan menyusun ringkasan laporan."
)
ACKNOWLEDGMENT_ANSWER = "Siap! Ada lagi yang bisa saya bantu seputar layanan Widi Laundry Coin Gatsu?"
NO_DATA_ANSWER = (
    "Data transaksi toko belum tersedia untuk sesi ini, jadi saya belum bisa memberi angka omzet atau jumlah pelanggan. "
    "Silakan buka kembali halaman Asisten dari aplikasi kasir agar data terbaru ikut terkirim, atau cek halaman Laporan."
)

OUT_OF_DOMAIN_ANSWER = (
    "Maaf, saya adalah asisten khusus informasi layanan Widi Laundry Coin Gatsu "
    "(tarif, kapasitas mesin, jam buka, lokasi, metode bayar, dan estimasi waktu). "
    "Saya tidak dapat menjawab pertanyaan di luar topik laundry."
)
UNKNOWN_INTENT_ANSWER = (
    "Untuk informasi lebih lanjut terkait layanan Widi Laundry Coin, "
    "silakan hubungi kasir di lokasi."
)


class AskRequest(BaseModel):
    question: str
    store_context: dict | None = None


class SentimentRequest(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


def rupiah(value) -> str:
    try:
        return "Rp" + f"{int(round(float(value))):,}".replace(",", ".")
    except (TypeError, ValueError):
        return "Rp0"


def format_store_context(ctx: dict, *, include_customer_names=True) -> str:
    """Ringkasan angka aktual dari backend, dipakai untuk prompt Gemini dan fallback lokal."""
    ctx = ctx or {}
    store = ctx.get("store") or {}
    customers = ctx.get("customers") or {}
    rev = ctx.get("revenue") or {}
    ops = ctx.get("operations") or {}

    def period(label, data):
        data = data or {}
        methods = {k: v for k, v in (data.get("payment_methods") or {}).items() if v}
        method_text = ", ".join(f"{k} {v}" for k, v in methods.items()) or "belum ada"
        return (
            f"- {label}: {data.get('orders', 0)} transaksi, omzet {rupiah(data.get('revenue'))} "
            f"({data.get('paid_orders', 0)} lunas {rupiah(data.get('paid_revenue'))}, "
            f"{data.get('unpaid_orders', 0)} belum bayar {rupiah(data.get('unpaid_revenue'))}); "
            f"metode bayar: {method_text}."
        )

    services = ctx.get("top_services_this_month") or []
    service_text = ", ".join(f"{s.get('name')} ({s.get('count')} order)" for s in services) or "belum ada"
    by_status = ops.get("active_by_status") or {}
    status_text = ", ".join(f"{name} {count}" for name, count in by_status.items()) or "tidak ada"
    names = [str(name) for name in (customers.get("customer_names") or []) if name] if include_customer_names else []
    names_text = f" Nama pelanggan: {', '.join(names)}." if names else ""

    return "\n".join(
        [
            f"Data aktual {store.get('name') or 'Widi Laundry Coin Gatsu'} "
            f"per {str(ctx.get('generated_at') or '')[:16].replace('T', ' ')} UTC:",
            f"- Pelanggan terdaftar: {customers.get('total', 0)} "
            f"(setuju disimpan kontaknya: {customers.get('with_consent', 0)}).{names_text}",
            period("Hari ini", rev.get("today")),
            period("7 hari terakhir", rev.get("last_7_days")),
            period("Bulan ini", rev.get("this_month")),
            period("Total keseluruhan", rev.get("all_time")),
            f"- Layanan terlaris bulan ini: {service_text}; mode terlaris: {ctx.get('top_mode_this_month') or 'belum ada'}.",
            f"- Order aktif: {ops.get('active_orders', 0)} ({status_text}).",
            f"- Karyawan terdaftar: {ops.get('staff_count', 0)}.",
        ]
    )


def current_time_wita(now: datetime | None = None) -> str:
    if now is None:
        now = datetime.now(WITA)
    elif now.tzinfo is None:
        now = now.replace(tzinfo=WITA)
    else:
        now = now.astimezone(WITA)
    return (
        f"Waktu saat ini: {HARI_INDONESIA[now.weekday()]}, {now.day} "
        f"{BULAN_INDONESIA[now.month - 1]} {now.year}, Pukul {now.strftime('%H:%M')} WITA"
    )


def is_clock_question(q: str) -> bool:
    return bool(re.fullmatch(
        r"(?:sekarang\s+)?(?:(?:jam|pukul|tanggal)\s+berapa|hari\s+apa|jam\s+sekarang)"
        r"(?:\s+sekarang)?[?!.]*",
        q,
    ))


def time_answer(now: datetime | None = None) -> str:
    if now is None:
        now = datetime.now(WITA)
    elif now.tzinfo is None:
        now = now.replace(tzinfo=WITA)
    else:
        now = now.astimezone(WITA)
    status = "Toko sedang buka" if 7 <= now.hour < 21 else "Toko sedang tutup"
    return f"{current_time_wita(now)}. {status}. {KNOWLEDGE_BASE['jam_operasional']}"


def intent_needs_confirmation(intent: str) -> bool:
    return bool((INTENTS.get(intent) or {}).get("perlu_konfirmasi"))


def with_confirmation_note(answer: str) -> str:
    if KONFIRMASI_NOTE in answer:
        return answer
    return f"{answer.rstrip()}\n\n{KONFIRMASI_NOTE}"


def build_instruction(store_context: dict | None, match: dict | None = None, question: str = "") -> str:
    matched_intent = (match or {}).get("intent")
    if matched_intent in {"sapaan", "tanggapan"}:
        return (
            "Kamu adalah asisten Widi Laundry Coin Gatsu. Balas sapaan atau ucapan terima kasih "
            "dengan ramah dan natural dalam Bahasa Indonesia, cukup satu atau dua kalimat. "
            "Tawarkan bantuan seputar layanan laundry bila sesuai. Jangan memperkenalkan topik lain, "
            "mengarang informasi toko, atau menyebut data pelanggan."
        )
    base_instruction = (
        SYSTEM_INSTRUCTION
        + "\n\n"
        + current_time_wita()
        + "\nGunakan waktu saat ini untuk menjawab pertanyaan hari, tanggal, atau jam, "
        "serta untuk menentukan apakah toko sedang buka (jam operasional 07.00-21.00 WITA setiap hari)."
    )
    if question:
        documents = RETRIEVAL.search(question)
        if documents:
            base_instruction += ("\n\nREFERENSI TOKO HASIL RETRIEVAL FAISS:\n" + "\n".join(documents)
                                 + "\nSampaikan catatan konfirmasi jika menggunakan referensi yang memerlukannya.")
    if matched_intent in INTENTS:
        item = INTENTS[matched_intent]
        perlu = bool(item.get("perlu_konfirmasi"))
        base_instruction += (
            f"\n\nINTENT COCOK (data resmi tim): {matched_intent}\n"
            f"Jawaban baku resmi: {item.get('jawaban', '')}\n"
            f"perlu_konfirmasi: {'true' if perlu else 'false'}\n"
            "Jawab luwes dalam Bahasa Indonesia yang ramah, tetapi fakta, tarif, dan ketentuan wajib "
            "100% berpatokan pada jawaban baku resmi ini; jangan menambah atau mengubah fakta."
        )
        if perlu:
            base_instruction += (
                " Karena perlu_konfirmasi true, akhiri jawaban dengan catatan bahwa informasi ini masih "
                "asumsi tim dan pengguna perlu memastikan kembali ke petugas/kasir."
            )
    elif matched_intent in KNOWLEDGE_BASE:
        base_instruction += f"\n\nJawaban baku untuk layanan ini: {KNOWLEDGE_BASE[matched_intent]}"
    if not store_context:
        return base_instruction
    return (
        base_instruction
        + "\n\nDATA AKTUAL TOKO (pakai angka ini apa adanya, jangan mengarang):\n"
        + format_store_context(store_context, include_customer_names=False)
        + "\nJika diminta laporan, susun ringkasan rapi: omzet & jumlah transaksi per periode, "
        "status pembayaran (lunas vs belum bayar), metode bayar, layanan terlaris, order aktif, dan karyawan."
    )


def is_analytics(q: str) -> bool:
    return any(keyword in q for keyword in ANALYTICS_KEYWORDS)


def detect_extra_intent(q: str) -> str | None:
    for intent, keywords in EXTRA_INTENT_KEYWORDS.items():
        if any(keyword in q for keyword in keywords):
            return intent
    return None


def classify(question: str, store_context: dict | None = None) -> dict:
    q = (question or "").strip().lower()
    if not q:
        return {
            "available": True,
            "in_domain": False,
            "intent": "empty",
            "confidence": 0.0,
            "perlu_konfirmasi": False,
            "answer": "Silakan masukkan pertanyaan seputar layanan Widi Laundry Coin.",
        }

    # SOP & lacak nota lebih spesifik, jadi dicek sebelum pertanyaan analitik ("SOP kasir ...").
    extra_intent = detect_extra_intent(q)
    if extra_intent:
        return {
            "available": True,
            "in_domain": True,
            "intent": extra_intent,
            "confidence": 1.0,
            "perlu_konfirmasi": False,
            "answer": KNOWLEDGE_BASE.get(extra_intent, UNKNOWN_INTENT_ANSWER),
        }

    # Pertanyaan analitik dijawab dari data aktual, jadi tidak perlu (dan tidak boleh) ditolak model TF-IDF.
    if is_analytics(q):
        return {
            "available": True,
            "in_domain": True,
            "intent": "laporan_analitik",
            "confidence": 1.0,
            "perlu_konfirmasi": False,
            "answer": format_store_context(store_context) if store_context else NO_DATA_ANSWER,
        }

    # Periksa seluruh pesan agar sapaan atau konfirmasi di awal tidak melewati domain gate.
    short_message = q.rstrip(" ?!.,")
    is_acknowledgment = bool(ACKNOWLEDGMENT_PATTERN.fullmatch(short_message))
    if is_acknowledgment or GREETING_PATTERN.fullmatch(short_message):
        return {
            "available": True,
            "in_domain": True,
            "intent": "tanggapan" if is_acknowledgment else "sapaan",
            "confidence": 1.0,
            "perlu_konfirmasi": False,
            "answer": ACKNOWLEDGMENT_ANSWER if is_acknowledgment else GREETING_ANSWER,
        }

    # Lapis 1 domain gate: kata kunci domain laundry
    has_keyword = any(kw in q for kw in LAUNDRY_KEYWORDS)
    is_time_question = is_clock_question(q)

    # Lapis 2 domain gate: klasifikasi intent + ambang probabilitas
    predicted_intent = "jam_operasional" if is_time_question else MODEL.predict([q])[0]
    if not is_time_question and hasattr(MODEL, "predict_proba"):
        max_prob = float(max(MODEL.predict_proba([q])[0]))
    else:
        max_prob = 1.0

    # Tarif dan lokasi perlu rujukan yang jelas agar harga umum dan pencarian usaha lain tidak salah diarahkan.
    ambiguous_price = predicted_intent == "harga_layanan" and not any(cue in q for cue in PRICE_CUES)
    ambiguous_location = predicted_intent == "lokasi_toko" and not any(cue in q for cue in LOCATION_CUES)
    ambiguous_service_time = (
        predicted_intent in {"estimasi_selesai", "jam_operasional"}
        and not any(cue in q for cue in SERVICE_TIME_CUES)
    )
    explicit_payment = predicted_intent == "metode_pembayaran" and any(cue in q for cue in PAYMENT_CUES)
    if not is_time_question and (
        not has_keyword
        or predicted_intent in {"out_of_domain", "luar_layanan"}
        or predicted_intent not in KNOWLEDGE_BASE
        or ambiguous_price
        or ambiguous_location
        or ambiguous_service_time
        or (max_prob < CONFIDENCE_THRESHOLD and not explicit_payment)
    ):
        return {
            "available": True,
            "in_domain": False,
            "intent": "out_of_domain",
            "confidence": round(max_prob, 3),
            "perlu_konfirmasi": False,
            "answer": OUT_OF_DOMAIN_ANSWER,
        }

    if is_time_question:
        intent = "jam_operasional"
        answer = time_answer()
    else:
        intent = predicted_intent
        answer = KNOWLEDGE_BASE.get(intent, UNKNOWN_INTENT_ANSWER)

    perlu_konfirmasi = intent_needs_confirmation(intent)
    if perlu_konfirmasi:
        answer = with_confirmation_note(answer)

    return {
        "available": True,
        "in_domain": True,
        "intent": intent,
        "confidence": round(max_prob, 3),
        "perlu_konfirmasi": perlu_konfirmasi,
        "answer": answer,
    }


def ask_gemini(
    question: str,
    store_context: dict | None = None,
    match: dict | None = None,
) -> str | None:
    """Jawaban Gemini; None berarti pakai jawaban lokal (TF-IDF / store_context)."""
    if not GEMINI_API_KEY:
        return None

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
    payload = {
        "systemInstruction": {"parts": [{"text": build_instruction(store_context, match, question)}]},
        "contents": [{"role": "user", "parts": [{"text": question}]}],
        "generationConfig": {"temperature": 0.4, "maxOutputTokens": 600},
    }

    try:
        response = httpx.post(
            url,
            headers={"x-goog-api-key": GEMINI_API_KEY},
            json=payload,
            timeout=GEMINI_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        candidates = response.json().get("candidates") or []
        if not candidates:
            return None
        parts = candidates[0].get("content", {}).get("parts") or []
        text = "".join(part.get("text", "") for part in parts).strip()
        return text or None
    except Exception as exc:  # offline, limit kuota, key salah, respons aneh
        logger.warning("Gemini gagal (%s), memakai jawaban TF-IDF", type(exc).__name__)
        return None


@app.get("/health")
def health():
    return {
        "status": "ok",
        "selected_model": artifact["model_name"],
        "eval_macro_f1": round(artifact["macro_f1"], 4),
        "gemini_configured": bool(GEMINI_API_KEY),
        "gemini_model": GEMINI_MODEL,
        "rag_documents": RETRIEVAL.index.ntotal,
        "sentiment_macro_f1": round(sentiment_artifact["macro_f1"], 4),
    }


@app.post("/predict-sentiment", dependencies=[Depends(internal_key_header)])
def predict_sentiment(req: SentimentRequest):
    model = sentiment_artifact["model"]
    probabilities = model.predict_proba([req.text])[0]
    index = probabilities.argmax()
    return {"sentiment": str(model.classes_[index]), "confidence": round(float(probabilities[index]), 3)}


@app.post("/ask", dependencies=[Depends(internal_key_header)])
def ask_assistant(req: AskRequest):
    result = classify(req.question, req.store_context)
    if not result["in_domain"]:
        return result

    answer = ask_gemini(req.question, req.store_context, result)
    if answer:
        if result.get("perlu_konfirmasi"):
            answer = with_confirmation_note(answer)
        result["answer"] = answer
        result["source"] = "gemini"
    elif result["intent"] in {"sapaan", "tanggapan"}:
        result["source"] = "lokal"
    else:
        # classify() sudah menyiapkan jawaban lokal; untuk analitik isinya ringkasan store_context.
        result["source"] = "store_context" if result["intent"] == "laporan_analitik" else "tfidf"
    return result
