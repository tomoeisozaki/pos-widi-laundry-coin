"""Local document embeddings and exact cosine search with FAISS."""

import csv
from pathlib import Path

import faiss
import numpy as np
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import make_pipeline


class LaundryRetrieval:
    def __init__(self, intents: dict, answers: dict, train_file: Path):
        self.documents = []
        searchable = []
        for name, answer in answers.items():
            if name == "luar_layanan":
                continue
            item = intents.get(name, {})
            confirmation = " Perlu konfirmasi ke petugas." if item.get("perlu_konfirmasi") else ""
            self.documents.append(f"[{name}] {answer}{confirmation}")
            searchable.append(" ".join([name.replace("_", " "), answer, item.get("maksud", "")]))

        with train_file.open(encoding="utf-8", newline="") as file:
            train_texts = [row["teks"] for row in csv.DictReader(file) if row["intent"] != "luar_layanan"]
        # Dense 32-dimensional latent-semantic embeddings, trained only on training texts and public facts.
        self.embedding_model = make_pipeline(
            TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True),
            TruncatedSVD(n_components=32, random_state=2026),
        )
        self.embedding_model.fit(train_texts + searchable)
        vectors = self.embed(searchable)
        faiss.omp_set_num_threads(1)
        self.index = faiss.IndexFlatIP(vectors.shape[1])
        self.index.add(vectors)

    def embed(self, texts):
        vectors = np.ascontiguousarray(self.embedding_model.transform(texts), dtype=np.float32)
        faiss.normalize_L2(vectors)
        return vectors

    def search(self, question: str, limit: int = 3) -> list[str]:
        scores, indices = self.index.search(self.embed([question]), min(limit, self.index.ntotal))
        return [self.documents[index] for score, index in zip(scores[0], indices[0]) if index >= 0 and score > 0]
