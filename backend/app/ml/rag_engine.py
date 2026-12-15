import json
from pathlib import Path
from typing import Any, Optional

import numpy as np

from app.config import settings
from app.ml.embedder import get_embedder


SECTION_PRIORITY = {
    "skills": 1,
    "projects": 2,
    "experience": 3,
    "certifications": 4,
    "education": 5,
    "knowledge": 6,
}


class AuraRagEngine:
    """
    Persistent local vector-store RAG engine. Stores chunk metadata and normalized
    384-d memory-light hashing vectors under backend/vector_store/. The vectors are
    lexical retrieval features, not MiniLM semantic embeddings.
    Indexes both candidate resume evidence chunks and technical knowledge chunks
    from datasets/questions.json.
    """

    def __init__(self) -> None:
        self._chunks: list[dict[str, Any]] = []
        self._embeddings: np.ndarray | None = None
        self._loaded = False

    @property
    def _meta_path(self) -> Path:
        return settings.vector_store_dir / "chunks.json"

    @property
    def _emb_path(self) -> Path:
        return settings.vector_store_dir / "embeddings.npy"

    @property
    def _backend_path(self) -> Path:
        return settings.vector_store_dir / "embedding_backend.txt"

    def _get_embedder(self):
        return get_embedder()

    def _load_if_exists(self) -> None:
        if self._loaded:
            return
        # Old vector stores may contain MiniLM vectors. Do not compare them with
        # hashing vectors: rebuild the index once when the encoder changes.
        backend_ok = self._backend_path.exists() and self._backend_path.read_text(encoding="utf-8").strip() == "hashing-384-v1"
        if backend_ok and self._meta_path.exists() and self._emb_path.exists():
            with self._meta_path.open("r", encoding="utf-8") as f:
                self._chunks = json.load(f)
            self._embeddings = np.load(self._emb_path)
            if self._embeddings.ndim != 2 or self._embeddings.shape[1] != 384 or len(self._chunks) != len(self._embeddings):
                self._chunks = []
                self._embeddings = np.empty((0, 384), dtype=np.float32)
        else:
            self._chunks = []
            self._embeddings = np.empty((0, 384), dtype=np.float32)
        self._loaded = True

    def _save(self) -> None:
        with self._meta_path.open("w", encoding="utf-8") as f:
            json.dump(self._chunks, f, indent=2)
        if self._embeddings is None or len(self._chunks) == 0:
            np.save(self._emb_path, np.empty((0, 384), dtype=np.float32))
        else:
            np.save(self._emb_path, self._embeddings.astype(np.float32))
        self._backend_path.write_text("hashing-384-v1", encoding="utf-8")

    def index_candidate_chunks(self, candidate: dict[str, Any]) -> int:
        """
        Chunks candidate profile sections (matching 13_rag_resume_screening.ipynb)
        and updates the persistent vector store for that candidate.
        """
        self._load_if_exists()
        cand_id = int(candidate["id"])
        cand_name = candidate.get("name", "Unknown")

        # Remove old chunks for this candidate so re-uploads don't duplicate
        keep_indices = [
            i
            for i, c in enumerate(self._chunks)
            if not (c["source_type"] == "resume" and c.get("candidate_id") == cand_id)
        ]
        self._chunks = [self._chunks[i] for i in keep_indices]
        if self._embeddings is not None and len(self._embeddings) > 0:
            self._embeddings = self._embeddings[keep_indices]
        else:
            self._embeddings = np.empty((0, 384), dtype=np.float32)

        new_chunks: list[dict[str, Any]] = []
        for section in ["education", "skills", "experience", "projects", "certifications"]:
            items = candidate.get(section) or []
            if isinstance(items, str):
                items = [items]
            for item in items:
                text = str(item).strip()
                if not text:
                    continue
                new_chunks.append(
                    {
                        "source_type": "resume",
                        "candidate_id": cand_id,
                        "candidate_name": cand_name,
                        "source_section": section,
                        "domain": "Resume",
                        "text": text,
                    }
                )

        if new_chunks:
            embedder = self._get_embedder()
            vecs = embedder.encode(
                [c["text"] for c in new_chunks],
                convert_to_numpy=True,
                normalize_embeddings=True,
                show_progress_bar=False,
            )
            self._chunks.extend(new_chunks)
            if len(self._embeddings) == 0:
                self._embeddings = vecs
            else:
                self._embeddings = np.vstack([self._embeddings, vecs])
        self._save()
        return len(new_chunks)

    def ensure_knowledge_index(self, questions: list[dict[str, Any]]) -> int:
        """
        Indexes technical knowledge documents built from questions.json
        (expected answers, key points, and concepts) if not yet indexed.
        """
        self._load_if_exists()
        has_knowledge = any(c["source_type"] == "knowledge" for c in self._chunks)
        if has_knowledge:
            return sum(1 for c in self._chunks if c["source_type"] == "knowledge")

        new_chunks: list[dict[str, Any]] = []
        for q in questions:
            key_points = "; ".join(q.get("expected_key_points", []))
            concepts = ", ".join(q.get("concepts", []))
            doc_text = (
                f"[{q['domain']} | {q['topic']} | {q['difficulty']}] "
                f"Q: {q['question_text']} "
                f"Summary: {q['expected_answer_summary']} "
                f"Key points: {key_points}. "
                f"Concepts: {concepts}."
            )
            new_chunks.append(
                {
                    "source_type": "knowledge",
                    "candidate_id": None,
                    "candidate_name": None,
                    "source_section": "knowledge",
                    "question_id": q["question_id"],
                    "domain": q["domain"],
                    "topic": q["topic"],
                    "text": doc_text,
                }
            )

        if new_chunks:
            embedder = self._get_embedder()
            vecs = embedder.encode(
                [c["text"] for c in new_chunks],
                convert_to_numpy=True,
                normalize_embeddings=True,
                show_progress_bar=False,
            )
            self._chunks.extend(new_chunks)
            if self._embeddings is None or len(self._embeddings) == 0:
                self._embeddings = vecs
            else:
                self._embeddings = np.vstack([self._embeddings, vecs])
            self._save()
        return len(new_chunks)

    def query(
        self,
        query_text: str,
        candidate_id: Optional[int] = None,
        source_type: str = "all",
        top_k: int = 5,
    ) -> list[dict[str, Any]]:
        self._load_if_exists()
        if not self._chunks or self._embeddings is None or len(self._embeddings) == 0:
            return []

        eligible_indices = []
        for idx, chunk in enumerate(self._chunks):
            if source_type != "all" and chunk["source_type"] != source_type:
                continue
            if candidate_id is not None and chunk["source_type"] == "resume" and chunk.get("candidate_id") != candidate_id:
                continue
            eligible_indices.append(idx)

        if not eligible_indices:
            return []

        embedder = self._get_embedder()
        q_vec = embedder.encode(
            [query_text],
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False,
        )[0]

        sub_emb = self._embeddings[eligible_indices]
        sims = sub_emb @ q_vec

        scored = []
        for pos, idx in enumerate(eligible_indices):
            c = self._chunks[idx]
            scored.append(
                {
                    "score": round(float(sims[pos]), 4),
                    "source_type": c["source_type"],
                    "candidate_id": c.get("candidate_id"),
                    "candidate_name": c.get("candidate_name"),
                    "source_section": c.get("source_section"),
                    "domain": c.get("domain"),
                    "question_id": c.get("question_id"),
                    "text": c["text"],
                }
            )

        scored.sort(key=lambda r: r["score"], reverse=True)
        return scored[:top_k]

    def stats(self, candidate_id: Optional[int] = None) -> dict[str, int]:
        self._load_if_exists()
        if candidate_id is not None:
            resume_chunks = sum(
                1
                for c in self._chunks
                if c["source_type"] == "resume" and c.get("candidate_id") == candidate_id
            )
        else:
            resume_chunks = sum(1 for c in self._chunks if c["source_type"] == "resume")
        knowledge_chunks = sum(1 for c in self._chunks if c["source_type"] == "knowledge")
        return {
            "total_chunks": resume_chunks + knowledge_chunks,
            "resume_chunks": resume_chunks,
            "knowledge_chunks": knowledge_chunks,
        }


rag_engine = AuraRagEngine()
