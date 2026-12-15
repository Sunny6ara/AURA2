from typing import Any, Optional

from app.models import CandidateProfile, InterviewSession, InterviewTurn, Question
from app.ml.rag_engine import rag_engine


DIFFICULTY_ORDER = ["easy", "medium", "hard"]


def step_difficulty(current: str, score: float, transition_rules: dict[str, str] | None = None) -> tuple[str, str]:
    """
    Uses the question's difficulty_transition metadata from datasets/questions.json
    and the live Hybrid Random Forest predicted score [0..5] to decide the next difficulty.
    """
    idx = DIFFICULTY_ORDER.index(current) if current in DIFFICULTY_ORDER else 0
    rules = transition_rules or {"correct": "increase", "partially_correct": "same", "incorrect": "decrease"}

    if score >= 3.8:
        outcome = "correct"
    elif score >= 2.4:
        outcome = "partially_correct"
    else:
        outcome = "incorrect"

    action = rules.get(outcome, "same")
    if action == "increase":
        next_idx = min(len(DIFFICULTY_ORDER) - 1, idx + 1)
    elif action == "decrease":
        next_idx = max(0, idx - 1)
    else:
        next_idx = idx

    return DIFFICULTY_ORDER[next_idx], f"Score {score:.2f}/5.0 ({outcome}) -> difficulty '{action}' to {DIFFICULTY_ORDER[next_idx]}"


def pick_initial_question(
    questions: list[Question],
    candidate: CandidateProfile,
    target_domains: list[str],
    starting_difficulty: str,
) -> tuple[Question, str, list[dict[str, Any]]]:
    pool = [q for q in questions if (not target_domains or q.domain in target_domains)]
    if not pool:
        pool = questions

    diff_pool = [q for q in pool if q.difficulty == starting_difficulty] or pool

    # Prefer a question aligning with candidate's extracted skills
    cand_skills = {s.lower() for s in (candidate.skills or [])}
    scored_candidates: list[tuple[int, Question]] = []
    for q in diff_pool:
        q_skills = {s.lower() for s in (q.skills or [])}
        overlap = len(cand_skills & q_skills)
        scored_candidates.append((overlap, q))

    scored_candidates.sort(key=lambda item: item[0], reverse=True)
    chosen = scored_candidates[0][1]

    rag_hits = rag_engine.query(
        query_text=f"{chosen.domain} {chosen.topic} {' '.join(chosen.concepts or [])}",
        candidate_id=candidate.id,
        source_type="all",
        top_k=3,
    )
    reason = (
        f"Opening question selected in {chosen.domain} ({chosen.difficulty}) "
        f"matched against candidate skill profile ({', '.join(candidate.skills[:5]) or 'general'})."
    )
    return chosen, reason, rag_hits


def pick_next_turn(
    session: InterviewSession,
    last_turn: InterviewTurn,
    last_question: Question,
    last_eval: dict[str, Any],
    all_questions: list[Question],
    candidate: CandidateProfile,
) -> dict[str, Any]:
    score = float(last_eval["predicted_score"])
    missing = last_eval.get("missing_concepts", [])
    used_qids = {t.question_id for t in session.turns}
    used_texts = {t.question_text for t in session.turns}

    next_diff, diff_note = step_difficulty(
        last_turn.difficulty,
        score,
        last_question.difficulty_transition,
    )

    # If the candidate had partial mastery or missed concepts and an unused follow-up exists,
    # probe deeper with the question's follow_up_questions first.
    follow_ups = [f for f in (last_question.follow_up_questions or []) if f not in used_texts]
    if not last_turn.is_follow_up and follow_ups and (2.0 <= score < 4.2 or missing):
        follow_up_text = follow_ups[0]
        rag_hits = rag_engine.query(
            query_text=f"{last_question.domain} {follow_up_text} {' '.join(missing)}",
            candidate_id=candidate.id,
            source_type="all",
            top_k=3,
        )
        reason = (
            f"{diff_note}. Follow-up triggered because response scored {score:.2f}/5.0"
            + (f" and missed concepts ({', '.join(missing)})" if missing else "")
            + "."
        )
        return {
            "question_id": last_question.question_id,
            "question_text": follow_up_text,
            "domain": last_question.domain,
            "difficulty": last_turn.difficulty,
            "is_follow_up": True,
            "adaptation_reason": reason,
            "rag_context": rag_hits,
            "next_difficulty": next_diff,
        }

    # Otherwise select an unseen question prioritizing target domains & weakest mastery
    pool = [q for q in all_questions if q.question_id not in used_qids]
    if session.target_domains:
        domain_pool = [q for q in pool if q.domain in session.target_domains]
        if domain_pool:
            pool = domain_pool
    if not pool:
        pool = [q for q in all_questions if q.question_text not in used_texts] or all_questions

    # Identify weakest domain from session.skill_mastery
    mastery = session.skill_mastery or {}
    weakest_domain: Optional[str] = None
    if mastery:
        weakest_domain = min(mastery.items(), key=lambda kv: kv[1].get("avg_score", 5.0))[0]

    candidates = [q for q in pool if q.difficulty == next_diff] or pool
    if score < 2.6 and weakest_domain:
        weak_matches = [q for q in candidates if q.domain == weakest_domain]
        if weak_matches:
            candidates = weak_matches
    elif score >= 3.8:
        # Broaden across unseen domains or deeper topics
        unseen_domain = [q for q in candidates if q.domain not in mastery]
        if unseen_domain:
            candidates = unseen_domain

    chosen = candidates[0]
    rag_hits = rag_engine.query(
        query_text=f"{chosen.domain} {chosen.topic} {' '.join(chosen.concepts or [])}",
        candidate_id=candidate.id,
        source_type="all",
        top_k=3,
    )
    reason = f"{diff_note}. Next question chosen in {chosen.domain} ({chosen.topic}, {chosen.difficulty})."

    return {
        "question_id": chosen.question_id,
        "question_text": chosen.question_text,
        "domain": chosen.domain,
        "difficulty": chosen.difficulty,
        "is_follow_up": False,
        "adaptation_reason": reason,
        "rag_context": rag_hits,
        "next_difficulty": chosen.difficulty,
    }
