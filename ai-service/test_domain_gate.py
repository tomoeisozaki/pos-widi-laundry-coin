"""Cek perilaku domain gate tanpa perlu menyalakan uvicorn.

Jalankan: python test_domain_gate.py
"""

import csv
import unittest
from pathlib import Path
from unittest.mock import ANY, patch

BASE_DIR = Path(__file__).resolve().parent
HAS_MODEL = (BASE_DIR / "intent_model.joblib").exists()

if HAS_MODEL:
    import main as ai_main
    from main import (
        INTENTS,
        KNOWLEDGE_BASE,
        KONFIRMASI_NOTE,
        build_instruction,
        classify,
        internal_key_valid,
        with_confirmation_note,
    )

OUT_OF_DOMAIN_QUESTIONS = [
    "cara membuat nasi goreng spesial",
    "siapa presiden indonesia saat ini",
    "prediksi harga saham besok",
    "tolong buatkan kode python sorting",
    "rekomendasi tempat wisata di bali",
    "berapa skor pertandingan bola tadi malam",
    "obat sakit kepala yang ampuh apa",
    "jelaskan rumus hukum newton kedua",
    "resep kue bolu kukus lembut",
    "bagaimana cara install windows 11",
]

IN_DOMAIN_QUESTIONS = [
    "Berapa tarif cuci dan kering per mesin?",
    "Jam buka dan tutup toko?",
    "Berapa kapasitas maksimal per mesin?",
    "Apa saja metode pembayaran yang diterima?",
    "Kalau cucian 9 kg kena berapa mesin?",
    "Alamat laundry dimana?",
    "Berapa lama cucian selesai?",
    "Bagaimana cara lacak nota cucian saya?",
    "Apa SOP kasir saat menerima cucian?",
]

GREETING_QUESTIONS = ["Halo", "hai, selamat pagi", "Assalamualaikum"]

ANALYTICS_QUESTIONS = [
    "berapa jumlah data pelanggan saat ini?",
    "berapa pendapatan hari ini?",
    "buatkan laporan keuangan minggu ini",
    "rekap omzet bulan ini",
    "berapa order yang sedang aktif?",
    "berapa jumlah karyawan?",
]

SAMPLE_CONTEXT = {
    "generated_at": "2026-06-15T10:00:00.000Z",
    "store": {"name": "Widi Laundry Coin Gatsu"},
    "customers": {"total": 12, "with_consent": 9, "customer_names": ["Andi", "Budi", "Citra"]},
    "revenue": {
        "today": {
            "orders": 5,
            "revenue": 150000,
            "paid_orders": 4,
            "paid_revenue": 120000,
            "unpaid_orders": 1,
            "unpaid_revenue": 30000,
            "payment_methods": {"Tunai": 3, "QRIS": 2, "Bayar nanti": 0},
        },
        "last_7_days": {
            "orders": 18,
            "revenue": 480000,
            "paid_orders": 15,
            "paid_revenue": 420000,
            "unpaid_orders": 3,
            "unpaid_revenue": 60000,
            "payment_methods": {"Tunai": 10, "QRIS": 8, "Bayar nanti": 0},
        },
        "this_month": {
            "orders": 40,
            "revenue": 1100000,
            "paid_orders": 36,
            "paid_revenue": 1000000,
            "unpaid_orders": 4,
            "unpaid_revenue": 100000,
            "payment_methods": {"Tunai": 24, "QRIS": 16, "Bayar nanti": 0},
        },
        "all_time": {
            "orders": 120,
            "revenue": 3200000,
            "paid_orders": 110,
            "paid_revenue": 3000000,
            "unpaid_orders": 10,
            "unpaid_revenue": 200000,
            "payment_methods": {"Tunai": 70, "QRIS": 50, "Bayar nanti": 0},
        },
    },
    "top_services_this_month": [{"name": "Cuci + Kering", "count": 21}],
    "top_mode_this_month": "self_service",
    "operations": {"active_orders": 3, "active_by_status": {"Diterima": 1, "Dicuci": 2}, "staff_count": 2},
}


@unittest.skipUnless(HAS_MODEL, "Jalankan train_and_eval.py untuk membuat intent_model.joblib")
class DomainGateTest(unittest.TestCase):
    def test_rejects_all_out_of_domain_questions(self):
        for question in OUT_OF_DOMAIN_QUESTIONS:
            with self.subTest(question=question):
                result = classify(question)
                self.assertFalse(result["in_domain"])
                self.assertEqual(result["intent"], "out_of_domain")
                self.assertTrue(result["answer"].startswith("Maaf"))

    def test_rejects_reviewed_out_of_domain_set(self):
        with (BASE_DIR / "data/luar_topik_uji.csv").open(encoding="utf-8", newline="") as source:
            questions = [row["teks"] for row in csv.DictReader(source)]
        self.assertGreaterEqual(len(questions), 10)
        for question in questions:
            with self.subTest(question=question):
                result = classify(question)
                self.assertFalse(result["in_domain"])
                self.assertEqual(result["intent"], "out_of_domain")

    def test_answers_in_domain_questions(self):
        for question in IN_DOMAIN_QUESTIONS:
            with self.subTest(question=question):
                result = classify(question)
                self.assertTrue(result["in_domain"])
                self.assertIn(result["intent"], KNOWLEDGE_BASE)
                self.assertTrue(result["answer"])

    def test_empty_question_is_refused(self):
        self.assertFalse(classify("   ")["in_domain"])

    def test_accepts_friendly_greetings(self):
        for question in GREETING_QUESTIONS:
            with self.subTest(question=question):
                result = classify(question)
                self.assertTrue(result["in_domain"])
                self.assertEqual(result["intent"], "sapaan")

    def test_greeting_does_not_swallow_service_question(self):
        result = classify("halo, berapa tarif cuci per mesin?")
        self.assertTrue(result["in_domain"])
        self.assertIn(result["intent"], KNOWLEDGE_BASE)

    def test_greetings_and_acknowledgments_use_gemini_with_local_fallback(self):
        from fastapi.testclient import TestClient

        with TestClient(ai_main.app) as client, patch.object(ai_main, "ask_gemini") as gemini:
            for question in ("Halo", "oke", "Mantap!", "terima kasih.", "oke terima kasih", "Baik, makasih ya!"):
                with self.subTest(question=question):
                    match = classify(question)
                    self.assertEqual(match["intent"], "sapaan" if question == "Halo" else "tanggapan")
                    for answer, source in (("Senang bisa membantu di Widi Laundry!", "gemini"), (None, "lokal")):
                        gemini.return_value = answer
                        response = client.post(
                            "/ask",
                            json={"question": question, "store_context": SAMPLE_CONTEXT},
                            headers={"X-Internal-Key": ai_main.INTERNAL_AI_KEY},
                        )
                        self.assertEqual(response.status_code, 200)
                        result = response.json()
                        self.assertEqual(result["intent"], match["intent"])
                        self.assertEqual(result["source"], source)
                        self.assertEqual(result["answer"], answer or match["answer"])
                        gemini.assert_called_with(question, SAMPLE_CONTEXT, ANY)
                    prompt = build_instruction(SAMPLE_CONTEXT, match, question)
                    self.assertIn("Widi Laundry Coin Gatsu", prompt)
                    self.assertNotIn("Rp150.000", prompt)

    def test_acknowledgment_prefix_does_not_bypass_domain_gate(self):
        from fastapi.testclient import TestClient

        with TestClient(ai_main.app) as client, patch.object(ai_main, "ask_gemini") as gemini:
            for question in ("oke, siapa presiden Indonesia pertama?", "mantap, prediksi harga saham besok", "oke terima kasih, siapa presiden Amerika?"):
                with self.subTest(question=question):
                    result = client.post("/ask", json={"question": question}, headers={"X-Internal-Key": ai_main.INTERNAL_AI_KEY}).json()
                    self.assertEqual(result["intent"], "out_of_domain")
            gemini.assert_not_called()
        self.assertEqual(classify("oke, berapa tarif cuci per mesin?")["intent"], "harga_layanan")

    def test_analytics_uses_store_context_numbers(self):
        for question in ANALYTICS_QUESTIONS:
            with self.subTest(question=question):
                result = classify(question, SAMPLE_CONTEXT)
                self.assertTrue(result["in_domain"])
                self.assertEqual(result["intent"], "laporan_analitik")
                self.assertIn("Pelanggan terdaftar: 12", result["answer"])
                self.assertIn("Nama pelanggan: Andi, Budi, Citra", result["answer"])
                self.assertIn("Rp150.000", result["answer"])
                self.assertIn("Rp1.100.000", result["answer"])

    def test_analytics_without_context_is_honest(self):
        result = classify("berapa omzet hari ini?")
        self.assertTrue(result["in_domain"])
        self.assertEqual(result["intent"], "laporan_analitik")
        self.assertIn("belum tersedia", result["answer"])

    def test_intents_json_is_primary_answer_source(self):
        self.assertEqual(len(INTENTS), 21)
        for intent, item in INTENTS.items():
            self.assertEqual(KNOWLEDGE_BASE[intent], item["jawaban"])
            self.assertIsInstance(item.get("perlu_konfirmasi"), bool)

    def test_confirmation_note_applied_for_unconfirmed_intent(self):
        result = classify("saya tiap minggu nyuci disini, ada harga langganan?")
        self.assertEqual(result["intent"], "promo_potongan")
        self.assertTrue(result["perlu_konfirmasi"])
        self.assertTrue(result["answer"].endswith(KONFIRMASI_NOTE))

        confirmed = classify("Berapa tarif cuci dan kering per mesin?")
        self.assertFalse(confirmed["perlu_konfirmasi"])
        self.assertNotIn(KONFIRMASI_NOTE, confirmed["answer"])

        self.assertTrue(with_confirmation_note("Jawaban Gemini.").endswith(KONFIRMASI_NOTE))

    def test_realtime_time_question_answers_actual_clock(self):
        for question in ("jam berapa sekarang?", "hari apa sekarang?", "tanggal berapa sekarang?"):
            with self.subTest(question=question):
                result = classify(question)
                self.assertTrue(result["in_domain"])
                self.assertIn("Waktu saat ini:", result["answer"])

    def test_gemini_instruction_includes_official_intent_answer_and_context(self):
        result = classify("bisa bayar qris?")
        instruction = build_instruction(None, result)
        self.assertIn(KNOWLEDGE_BASE[result["intent"]], instruction)
        self.assertIn("perlu_konfirmasi: true", instruction)

        analytics = classify("berapa omzet hari ini?", SAMPLE_CONTEXT)
        prompt = build_instruction(SAMPLE_CONTEXT, analytics)
        self.assertIn("Rp150.000", prompt)
        self.assertNotIn("Andi", prompt)

    def test_rag_retrieves_relevant_store_facts_and_includes_them_in_prompt(self):
        question = "berapa harga sabun dan pelembut per sachet?"
        documents = ai_main.RETRIEVAL.search(question)
        self.assertTrue(any("[bahan_tambahan]" in document and "per sachet" in document for document in documents), documents)
        prompt = build_instruction(None, classify(question), question)
        self.assertIn("REFERENSI TOKO HASIL RETRIEVAL FAISS", prompt)
        self.assertIn("Contoh gaya jawaban", prompt)
        self.assertIn("Rp2.000 per sachet", prompt)

    def test_gemini_timeout_and_quota_fallback(self):
        from fastapi.testclient import TestClient
        import httpx

        response = httpx.Response(429, request=httpx.Request("POST", "https://example.com"))
        with TestClient(ai_main.app) as client, patch.object(ai_main, "GEMINI_API_KEY", "demo"):
            for failure in (httpx.ReadTimeout("timeout"), httpx.HTTPStatusError("quota", request=response.request, response=response)):
                with patch.object(ai_main.httpx, "post", side_effect=failure):
                    result = client.post("/ask", json={"question": "Berapa tarif cuci dan kering per mesin?"},
                                         headers={"X-Internal-Key": ai_main.INTERNAL_AI_KEY})
                    self.assertEqual(result.status_code, 200)
                    self.assertEqual(result.json()["source"], "tfidf")

    def test_swagger_and_sentiment_require_internal_key_only_for_inference(self):
        from fastapi.testclient import TestClient

        with TestClient(ai_main.app) as client, patch.object(ai_main, "INTERNAL_AI_KEY", "kunci-uji"):
            self.assertEqual(client.get("/docs").status_code, 200)
            schema = client.get("/openapi.json").json()
            self.assertIn("APIKeyHeader", schema["components"]["securitySchemes"])
            self.assertEqual(client.post("/predict-sentiment", json={"text": "cucian masih kotor"}).status_code, 401)
            headers = {"X-Internal-Key": "kunci-uji"}
            self.assertEqual(client.post("/predict-sentiment", json={"text": " "}, headers=headers).status_code, 422)
            response = client.post("/predict-sentiment", json={"text": "hasil cucian bersih dan wangi sekali"}, headers=headers)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["sentiment"], "positif")

    def test_internal_key_only_enforced_when_configured(self):
        original = ai_main.INTERNAL_AI_KEY
        try:
            ai_main.INTERNAL_AI_KEY = ""
            self.assertTrue(internal_key_valid(None))

            ai_main.INTERNAL_AI_KEY = "kunci-rahasia"
            self.assertFalse(internal_key_valid(None))
            self.assertFalse(internal_key_valid("salah"))
            self.assertTrue(internal_key_valid("kunci-rahasia"))
        finally:
            ai_main.INTERNAL_AI_KEY = original

    def test_ask_rejects_requests_without_matching_internal_key(self):
        from fastapi.testclient import TestClient

        original = ai_main.INTERNAL_AI_KEY
        ai_main.INTERNAL_AI_KEY = "kunci-rahasia"
        try:
            client = TestClient(ai_main.app)
            self.assertEqual(client.post("/ask", json={"question": "halo"}).status_code, 401)
            self.assertEqual(client.get("/health").status_code, 200)
            with patch.object(ai_main, "ask_gemini", return_value=None):
                allowed = client.post(
                    "/ask",
                    json={"question": "halo"},
                    headers={"X-Internal-Key": "kunci-rahasia"},
                )
            self.assertEqual(allowed.status_code, 200)
        finally:
            ai_main.INTERNAL_AI_KEY = original


if __name__ == "__main__":
    unittest.main()
