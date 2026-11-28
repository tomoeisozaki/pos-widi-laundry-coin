# AI Service — AI

FastAPI + scikit-learn: TF-IDF + klasifikasi intent, domain gate untuk menolak topik di luar laundry, jawaban dari basis pengetahuan (Gemini opsional).

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Target: bandingkan 2 model dengan macro-F1 pada data uji; 10/10 pertanyaan di luar topik ditolak.
