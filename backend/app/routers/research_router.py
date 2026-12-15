import csv
import json
from pathlib import Path

from fastapi import APIRouter, Depends

from app.auth import get_current_user
from app.config import settings
from app.models import User


router = APIRouter(prefix="/api/research", tags=["Research Benchmarks"])


def _read_csv_records(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open("r", encoding="utf-8") as f:
        return list(csv.DictReader(f))


@router.get("/benchmarks")
def get_research_benchmarks(current_user: User = Depends(get_current_user)):
    split_path = settings.results_dir / "splits" / "fixed_question_level_split.json"
    split_info = {}
    if split_path.exists():
        with split_path.open("r", encoding="utf-8") as f:
            raw = json.load(f)
        split_info = {
            "seed": raw.get("seed"),
            "split_method": raw.get("split_method"),
            "total_questions": raw.get("total_questions"),
            "train_questions": raw.get("train_questions"),
            "test_questions": raw.get("test_questions"),
            "train_answers": raw.get("train_answers"),
            "test_answers": raw.get("test_answers"),
        }

    hybrid_comp = _read_csv_records(settings.results_dir / "hybrid_model_comparison.csv")
    feature_imp = _read_csv_records(settings.results_dir / "hybrid_feature_importance.csv")
    qwen_rubric = _read_csv_records(settings.results_dir / "qwen3_rubric_comparison.csv")
    resume_methods = _read_csv_records(settings.results_dir / "resume" / "resume_method_summary.csv")
    rag_comp = _read_csv_records(settings.results_dir / "resume" / "rag_three_candidate_comparison.csv")

    qwen_subset_metrics = {}
    qm_path = settings.results_dir / "qwen3_metrics.json"
    if qm_path.exists():
        with qm_path.open("r", encoding="utf-8") as f:
            qwen_subset_metrics = json.load(f)

    # Full 198 held-out test metrics from 05_qwen3_evaluator.ipynb + 04_hybrid_evaluator.ipynb
    reported_comparison = [
        {
            "model": "Hybrid Random Forest (04_hybrid_evaluator.ipynb)",
            "mae": 0.7847,
            "pearson": 0.7316,
            "spearman": 0.7268,
            "test_answers": 198,
            "note": "Baseline untuned Hybrid RF on fixed 22-question / 198-answer held-out split",
        },
        {
            "model": "Hybrid Random Forest Tuned (hybrid_evaluator_tuned.pkl)",
            "mae": 0.7759,
            "pearson": 0.7337,
            "spearman": 0.7224,
            "test_answers": 198,
            "note": "Active CPU model in AURA backend (RandomizedSearchCV, 5-fold GroupKFold)",
        },
        {
            "model": "Qwen3-4B-Instruct-2507 (05_qwen3_evaluator.ipynb)",
            "mae": 0.5545,
            "pearson": 0.8999,
            "spearman": 0.8811,
            "test_answers": 198,
            "note": "Offline Colab 4-bit GPU experiment on full 198 held-out test answers",
        },
    ]

    return {
        "disclaimer": (
            "Experimental research findings from offline Colab notebooks on the 110-question / 990-answer dataset. "
            "These metrics are research benchmarks, not live candidate scores or end-to-end platform validation."
        ),
        "dataset_split": split_info,
        "reported_comparison": reported_comparison,
        "hybrid_baselines_table": hybrid_comp,
        "hybrid_feature_importance": feature_imp,
        "qwen_rubric_comparison": qwen_rubric,
        "qwen_subset_metrics_108": qwen_subset_metrics,
        "resume_method_summary": resume_methods,
        "rag_three_candidate_comparison": rag_comp,
    }
