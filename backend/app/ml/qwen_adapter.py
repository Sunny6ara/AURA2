from typing import Any, Optional
import httpx

from app.config import settings


async def evaluate_with_qwen_endpoint(
    question_text: str,
    expected_answer: str,
    required_concepts: list[str],
    candidate_answer: str,
) -> Optional[dict[str, Any]]:
    """
    Optional adapter for Qwen/Qwen3-4B-Instruct-2507 when an external GPU inference
    server is configured via AURA_QWEN_ENDPOINT. Never fabricates scores when unavailable.
    """
    endpoint = settings.aura_qwen_endpoint.strip()
    if not endpoint:
        return None

    payload = {
        "question_text": question_text,
        "expected_answer": expected_answer,
        "required_concepts": required_concepts,
        "candidate_answer": candidate_answer,
    }
    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(endpoint, json=payload)
        resp.raise_for_status()
        data = resp.json()

    required = ["correctness", "concept_coverage", "relevance", "completeness"]
    if not all(k in data for k in required):
        return None

    scores = {k: max(1.0, min(5.0, float(data[k]))) for k in required}
    overall = (
        scores["correctness"] * 0.35
        + scores["concept_coverage"] * 0.30
        + scores["relevance"] * 0.20
        + scores["completeness"] * 0.15
    )
    return {
        "evaluator_model": "Qwen/Qwen3-4B-Instruct-2507 (remote)",
        "predicted_score": round(overall, 4),
        "dimension_scores": scores,
        "feedback": data.get("feedback", "Evaluated by remote Qwen3-4B-Instruct endpoint."),
    }
