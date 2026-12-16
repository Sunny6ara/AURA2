import json
import re
from typing import Any

import joblib
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.config import settings
from app.ml.embedder import get_embedder


def normalize_text(text: str) -> str:
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def compute_concept_coverage(candidate_answer: str, required_concepts: list[str]) -> tuple[float, list[str], list[str]]:
    norm_ans = normalize_text(candidate_answer)
    req_norm = [(c, normalize_text(c)) for c in required_concepts if normalize_text(c)]
    matched: list[str] = []
    missing: list[str] = []
    for orig, norm_c in req_norm:
        if norm_c in norm_ans:
            matched.append(orig)
        else:
            missing.append(orig)
    cov = (len(matched) / len(req_norm)) if req_norm else 0.0
    return cov, matched, missing


class HybridAnswerEvaluator:
    """
    Production wrapper around the trained AURA Hybrid Random Forest model
    (models/hybrid/hybrid_evaluator_tuned.pkl + tfidf_vectorizer.pkl) and
    the memory-light hashing encoder (not MiniLM).

    If the Colab sklearn 1.6.1 Tree pickle cannot be unpickled under the installed
    scikit-learn runtime, deterministically reconstructs the exact tuned estimator
    from models/hybrid/best_hyperparameters.json on the canonical 792 training rows
    (fixed_question_level_split.json, random_state=42) without modifying models/hybrid/.
    """

    def __init__(self) -> None:
        self._rf_model = None
        self._tfidf = None
        self._embedder = None
        self._train_len_mean: float = 0.0
        self._train_len_std: float = 1.0
        self._model_label: str = "Hybrid Random Forest (lite lexical feature mode; MiniLM benchmark calibration not guaranteed)"
        self._loaded: bool = False

    def _ensure_loaded(self) -> None:
        if self._loaded:
            return

        self._embedder = get_embedder()
        self._train_len_mean, self._train_len_std = self._compute_train_length_stats()

        model_path = settings.models_dir / "hybrid" / "hybrid_evaluator_tuned.pkl"
        if not model_path.exists():
            model_path = settings.models_dir / "hybrid" / "hybrid_evaluator.pkl"
        tfidf_path = settings.models_dir / "hybrid" / "tfidf_vectorizer.pkl"
        local_cache = settings.vector_store_dir / "hybrid_evaluator_runtime.joblib"

        try:
            self._rf_model = joblib.load(model_path)
            self._tfidf = joblib.load(tfidf_path)
            # Smoke-test predict to ensure Cython Tree binary compatibility
            self._rf_model.predict(np.array([[0.5, 0.5, 0.5, 0.0]], dtype=float))
        except Exception:
            if local_cache.exists():
                cached = joblib.load(local_cache)
                self._rf_model = cached["rf_model"]
                self._tfidf = cached["tfidf"]
                self._train_len_mean = cached["train_len_mean"]
                self._train_len_std = cached["train_len_std"]
                self._model_label = "Hybrid Random Forest (rebuilt; lite lexical feature mode)"
            else:
                self._rebuild_runtime_model(local_cache)

        self._loaded = True

    def _load_training_records(self) -> list[dict[str, Any]]:
        with (settings.results_dir / "splits" / "fixed_question_level_split.json").open("r", encoding="utf-8") as f:
            train_qids = set(json.load(f)["train_question_ids"])
        with (settings.datasets_dir / "questions.json").open("r", encoding="utf-8") as f:
            q_lookup = {q["question_id"]: q for q in json.load(f)["questions"]}
        with (settings.datasets_dir / "candidate_answers.json").open("r", encoding="utf-8") as f:
            answers = json.load(f)["answers"]
        with (settings.datasets_dir / "annotations.json").open("r", encoding="utf-8") as f:
            ann_lookup = {a["answer_id"]: a for a in json.load(f)["annotations"]}

        rows = []
        for ans in answers:
            if ans["question_id"] not in train_qids:
                continue
            q = q_lookup[ans["question_id"]]
            ann = ann_lookup[ans["answer_id"]]
            rows.append(
                {
                    "expected_answer": q["expected_answer"]["summary"],
                    "candidate_answer": ans["answer"]["text"],
                    "required_concepts": q.get("required_concepts", []),
                    "overall_score": float(ann["overall_score"]),
                }
            )
        return rows

    def _rebuild_runtime_model(self, cache_path) -> None:
        train_rows = self._load_training_records()
        hp_path = settings.models_dir / "hybrid" / "best_hyperparameters.json"
        with hp_path.open("r", encoding="utf-8") as f:
            best_params = json.load(f)

        expected_list = [r["expected_answer"] for r in train_rows]
        candidate_list = [r["candidate_answer"] for r in train_rows]

        tfidf = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
        tfidf.fit(expected_list + candidate_list)
        exp_tf = tfidf.transform(expected_list)
        cand_tf = tfidf.transform(candidate_list)
        tfidf_sims = np.diag(cosine_similarity(exp_tf, cand_tf))

        exp_emb = self._embedder.encode(expected_list, show_progress_bar=False)
        cand_emb = self._embedder.encode(candidate_list, show_progress_bar=False)
        sem_sims = np.diag(cosine_similarity(exp_emb, cand_emb))

        covs = np.array(
            [compute_concept_coverage(r["candidate_answer"], r["required_concepts"])[0] for r in train_rows],
            dtype=float,
        )
        lengths = np.array([len(r["candidate_answer"].split()) for r in train_rows], dtype=float)
        mean = float(lengths.mean())
        std = float(lengths.std(ddof=1)) if len(lengths) > 1 else 1.0
        len_norm = (lengths - mean) / std

        X_train = np.column_stack([tfidf_sims, sem_sims, covs, len_norm])
        y_train = np.array([r["overall_score"] for r in train_rows], dtype=float)

        rf = RandomForestRegressor(**best_params, random_state=42, n_jobs=1)
        rf.fit(X_train, y_train)

        self._rf_model = rf
        self._tfidf = tfidf
        self._train_len_mean = mean
        self._train_len_std = std
        self._model_label = "Hybrid Random Forest (rebuilt; lite lexical feature mode)"

        joblib.dump(
            {
                "rf_model": rf,
                "tfidf": tfidf,
                "train_len_mean": mean,
                "train_len_std": std,
            },
            cache_path,
        )

    def _compute_train_length_stats(self) -> tuple[float, float]:
        split_path = settings.results_dir / "splits" / "fixed_question_level_split.json"
        answers_path = settings.datasets_dir / "candidate_answers.json"

        with split_path.open("r", encoding="utf-8") as f:
            train_qids = set(json.load(f)["train_question_ids"])
        with answers_path.open("r", encoding="utf-8") as f:
            answers = json.load(f)["answers"]

        lengths = [len(a["answer"]["text"].split()) for a in answers if a["question_id"] in train_qids]
        if not lengths:
            return 25.0, 12.0
        arr = np.array(lengths, dtype=float)
        mean = float(arr.mean())
        std = float(arr.std(ddof=1)) if len(arr) > 1 else 1.0
        return mean, (std if std > 0 else 1.0)

    def evaluate(
        self,
        expected_answer: str,
        candidate_answer: str,
        required_concepts: list[str],
    ) -> dict[str, Any]:
        # Reject empty/trivial submissions before loading or querying the ML model.
        candidate_answer = (candidate_answer or "").strip()
        if len(candidate_answer) < 3 or len(candidate_answer.split()) < 2:
            return {
                "evaluator_model": "Hybrid evaluator (trivial-answer rejection)",
                "predicted_score": 0.0,
                "tfidf_similarity": 0.0,
                "semantic_similarity": 0.0,
                "concept_coverage": 0.0,
                "answer_length": len(candidate_answer.split()),
                "length_normalized": 0.0,
                "matched_concepts": [],
                "missing_concepts": list(required_concepts or []),
                "dimension_scores": {
                    "semantic_alignment": 0.0,
                    "lexical_alignment": 0.0,
                    "concept_coverage_score": 0.0,
                },
                "feedback": "Answer is too short or does not contain enough content to evaluate.",
            }

        self._ensure_loaded()

        exp_vec = self._tfidf.transform([expected_answer])
        cand_vec = self._tfidf.transform([candidate_answer])
        tfidf_sim = float(cosine_similarity(exp_vec, cand_vec)[0][0])

        embs = self._embedder.encode([expected_answer, candidate_answer], show_progress_bar=False)
        sem_sim = float(cosine_similarity([embs[0]], [embs[1]])[0][0])

        concept_cov, matched, missing = compute_concept_coverage(candidate_answer, required_concepts)

        word_count = len(candidate_answer.split())
        length_norm = (word_count - self._train_len_mean) / self._train_len_std

        X = np.array([[tfidf_sim, sem_sim, concept_cov, length_norm]], dtype=float)
        raw_pred = float(self._rf_model.predict(X)[0])
        predicted_score = float(np.clip(raw_pred, 0.0, 5.0))

        feedback_parts = []
        if predicted_score >= 4.0:
            feedback_parts.append("Strong technical response aligning closely with expected concepts.")
        elif predicted_score >= 2.75:
            feedback_parts.append("Partially accurate response with room for deeper concept coverage.")
        else:
            feedback_parts.append("Needs stronger technical accuracy and coverage of core concepts.")

        if missing:
            feedback_parts.append(f"Missing required concepts: {', '.join(missing)}.")
        if word_count < 10:
            feedback_parts.append("Answer is very brief; elaborating on mechanism and trade-offs will improve completeness.")

        return {
            "evaluator_model": self._model_label,
            "predicted_score": round(predicted_score, 4),
            "tfidf_similarity": round(tfidf_sim, 4),
            "semantic_similarity": round(sem_sim, 4),
            "concept_coverage": round(concept_cov, 4),
            "answer_length": word_count,
            "length_normalized": round(length_norm, 4),
            "matched_concepts": matched,
            "missing_concepts": missing,
            "dimension_scores": {
                "semantic_alignment": round(max(0.0, min(5.0, sem_sim * 5.0)), 2),
                "lexical_alignment": round(max(0.0, min(5.0, tfidf_sim * 5.0)), 2),
                "concept_coverage_score": round(concept_cov * 5.0, 2),
            },
            "feedback": " ".join(feedback_parts),
        }


hybrid_evaluator = HybridAnswerEvaluator()
