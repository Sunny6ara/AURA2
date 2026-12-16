"""Optional Gemini evaluator for AURA's existing Hybrid Random Forest pipeline.

The API key is read only from GEMINI_API_KEY. Gemini is an additional evaluator;
this module never changes or retrains the research Random Forest model.
"""
from __future__ import annotations

import json
import os
from typing import Any

import httpx


GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_TIMEOUT_SECONDS = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "25"))

_RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "score": {"type": "NUMBER"},
        "is_relevant": {"type": "BOOLEAN"},
        "technical_correctness": {"type": "NUMBER"},
        "conceptual_understanding": {"type": "NUMBER"},
        "completeness": {"type": "NUMBER"},
        "explanation_quality": {"type": "NUMBER"},
        "matched_concepts": {"type": "ARRAY", "items": {"type": "STRING"}},
        "missing_concepts": {"type": "ARRAY", "items": {"type": "STRING"}},
        "strengths": {"type": "ARRAY", "items": {"type": "STRING"}},
        "improvements": {"type": "ARRAY", "items": {"type": "STRING"}},
        "feedback": {"type": "STRING"},
    },
    "required": [
        "score", "is_relevant", "technical_correctness", "conceptual_understanding",
        "completeness", "explanation_quality", "matched_concepts", "missing_concepts",
        "strengths", "improvements", "feedback",
    ],
}


def _number(value: Any, default: float = 0.0) -> float:
    try:
        number = float(value)
        return max(0.0, min(5.0, number))
    except (TypeError, ValueError):
        return default


async def evaluate_with_gemini(
    *, question_text: str, expected_answer: str, required_concepts: list[str], candidate_answer: str
) -> dict[str, Any] | None:
    """Return validated Gemini evaluation, or None when not configured/unavailable."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    prompt = f"""You are a strict but fair technical assessment evaluator. Evaluate only the candidate's answer to the question.

SCORING RULES:
- Score from 0 to 5. Award marks for technically correct meaning, not exact wording.
- Do not reward length, confidence, or copied question text by themselves.
- Irrelevant, nonsense, random characters, or an answer that does not address the question must have score 0 and is_relevant=false.
- A partially correct answer receives partial marks. Do not require every reference phrase verbatim.
- Treat the reference answer as guidance, not the only acceptable wording.
- Consider the required concepts, but recognize valid synonyms and equivalent explanations.
- Penalize factual errors and contradictions.
- Feedback must be concise and evidence-based. Do not invent claims absent from the answer.
- All dimension scores use the same 0-to-5 scale.

QUESTION:
{question_text}

REFERENCE ANSWER:
{expected_answer}

REQUIRED CONCEPTS:
{json.dumps(required_concepts, ensure_ascii=False)}

CANDIDATE ANSWER:
{candidate_answer}

Return only the requested structured evaluation."""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
    body = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
            "responseSchema": _RESPONSE_SCHEMA,
        },
    }
    try:
        async with httpx.AsyncClient(timeout=GEMINI_TIMEOUT_SECONDS) as client:
            response = await client.post(url, params={"key": api_key}, json=body)
            response.raise_for_status()
        payload = response.json()
        text = payload["candidates"][0]["content"]["parts"][0]["text"]
        data = json.loads(text)
        if not isinstance(data, dict):
            return None
        required = ("score", "is_relevant", "technical_correctness", "conceptual_understanding",
                    "completeness", "explanation_quality", "feedback")
        if any(key not in data for key in required):
            return None
        return {
            "score": 0.0 if data["is_relevant"] is False else _number(data["score"]),
            "is_relevant": bool(data["is_relevant"]),
            "technical_correctness": _number(data["technical_correctness"]),
            "conceptual_understanding": _number(data["conceptual_understanding"]),
            "completeness": _number(data["completeness"]),
            "explanation_quality": _number(data["explanation_quality"]),
            "matched_concepts": [str(x) for x in data.get("matched_concepts", [])][:30],
            "missing_concepts": [str(x) for x in data.get("missing_concepts", [])][:30],
            "strengths": [str(x) for x in data.get("strengths", [])][:8],
            "improvements": [str(x) for x in data.get("improvements", [])][:8],
            "feedback": str(data["feedback"])[:2000],
            "model": GEMINI_MODEL,
        }
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError, json.JSONDecodeError):
        return None


async def combine_with_gemini(
    baseline: dict[str, Any], *, question_text: str, expected_answer: str,
    required_concepts: list[str], candidate_answer: str,
) -> dict[str, Any]:
    """Blend Gemini (70%) with the existing RF (30%); report fallback honestly."""
    answer = (candidate_answer or "").strip()
    words = answer.split()

    # Cheap deterministic rejection prevents trivial input from inheriting RF's baseline.
    if len(answer) < 3 or len(words) < 2:
        baseline.update({
            "predicted_score": 0.0,
            "evaluator_model": "Hybrid RF + Gemini (hard-rejection guard)",
            "gemini_status": "skipped_trivial_answer",
            "gemini_score": None,
            "feedback": "Answer is too short or does not contain enough content to evaluate.",
        })
        return baseline

    ai = await evaluate_with_gemini(
        question_text=question_text, expected_answer=expected_answer,
        required_concepts=required_concepts, candidate_answer=answer,
    )
    rf_score = max(0.0, min(5.0, float(baseline.get("predicted_score", 0.0))))

    if ai is None:
        # If API is not configured or fails, do not claim Gemini ran. Avoid RF false positives
        # for answers with no lexical/concept evidence.
        tfidf = float(baseline.get("tfidf_similarity", 0.0))
        coverage = float(baseline.get("concept_coverage", 0.0))
        if tfidf < 0.03 and coverage == 0.0:
            rf_score = min(rf_score, 0.5)
        baseline.update({
            "predicted_score": round(rf_score, 2),
            "evaluator_model": "Hybrid Random Forest (Gemini unavailable; fallback)",
            "gemini_status": "not_configured_or_unavailable",
            "gemini_score": None,
            "feedback": baseline.get("feedback", "") + " Gemini evaluation was unavailable; Random Forest fallback used.",
        })
        return baseline

    final_score = 0.0 if not ai["is_relevant"] else (0.70 * ai["score"] + 0.30 * rf_score)
    baseline.update({
        "predicted_score": round(max(0.0, min(5.0, final_score)), 2),
        "evaluator_model": f"Gemini {ai['model']} + Hybrid Random Forest (70/30)",
        "gemini_status": "success",
        "gemini_score": round(ai["score"], 2),
        "rf_baseline_score": round(rf_score, 2),
        "gemini_relevant": ai["is_relevant"],
        "matched_concepts": ai["matched_concepts"] or baseline.get("matched_concepts", []),
        "missing_concepts": ai["missing_concepts"] or baseline.get("missing_concepts", []),
        "strengths": ai["strengths"],
        "improvement_suggestions": ai["improvements"],
        "dimension_scores": {
            **baseline.get("dimension_scores", {}),
            "gemini_technical_correctness": round(ai["technical_correctness"], 2),
            "gemini_conceptual_understanding": round(ai["conceptual_understanding"], 2),
            "gemini_completeness": round(ai["completeness"], 2),
            "gemini_explanation_quality": round(ai["explanation_quality"], 2),
        },
        "feedback": ai["feedback"],
    })
    return baseline
