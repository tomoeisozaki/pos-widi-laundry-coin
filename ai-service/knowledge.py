"""Load the effective business answers shared by serving and DS validation."""

import json
from pathlib import Path


def load_knowledge(base_dir: Path):
    with (base_dir / "data/intents.json").open(encoding="utf-8") as file:
        intents = json.load(file)["intents"]
    with (base_dir / "dataset_intent.json").open(encoding="utf-8") as file:
        updates = json.load(file)["knowledge_base"]
    for intent, key in (("harga_layanan", "tarif"), ("jenis_layanan", "jenis_layanan"),
                        ("bahan_tambahan", "bahan_tambahan"), ("status_pesanan", "status_pesanan")):
        intents[intent]["jawaban"] = updates[key]
    answers = {name: item["jawaban"] for name, item in intents.items()}
    answers.update({key: updates[key] for key in ("lacak_nota", "sop_kasir")})
    return intents, answers
