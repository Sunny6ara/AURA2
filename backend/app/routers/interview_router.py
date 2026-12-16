from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import (
    CandidateProfile,
    InterviewSession,
    InterviewTurn,
    Question,
    User,
)
from app.schemas import InterviewAnswerRequest, InterviewStartRequest
from app.ml.adaptive_engine import pick_initial_question, pick_next_turn
from app.ml.hybrid_evaluator import hybrid_evaluator
from app.ml.gemini_evaluator import combine_with_gemini


router = APIRouter(prefix="/api/interviews", tags=["Adaptive Interview"])


def _serialize_session(session: InterviewSession, candidate: CandidateProfile | None) -> dict:
    return {
        "id": session.id,
        "candidate_id": session.candidate_id,
        "candidate_name": candidate.name if candidate else f"Candidate #{session.candidate_id}",
        "job_id": session.job_id,
        "status": session.status,
        "current_difficulty": session.current_difficulty,
        "max_turns": session.max_turns,
        "target_domains": session.target_domains,
        "skill_mastery": session.skill_mastery,
        "overall_score": session.overall_score,
        "created_at": session.created_at.isoformat(),
        "turns": [
            {
                "id": t.id,
                "turn_index": t.turn_index,
                "question_id": t.question_id,
                "question_text": t.question_text,
                "domain": t.domain,
                "difficulty": t.difficulty,
                "is_follow_up": t.is_follow_up,
                "adaptation_reason": t.adaptation_reason,
                "rag_context": t.rag_context,
                "candidate_answer": t.candidate_answer,
                "evaluator_model": t.evaluator_model,
                "predicted_score": t.predicted_score,
                "tfidf_similarity": t.tfidf_similarity,
                "semantic_similarity": t.semantic_similarity,
                "concept_coverage": t.concept_coverage,
                "matched_concepts": t.matched_concepts,
                "missing_concepts": t.missing_concepts,
                "feedback": t.feedback,
            }
            for t in session.turns
        ],
    }


@router.get("")
def list_interviews(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(InterviewSession)
    if current_user.role == "candidate":
        cand = db.query(CandidateProfile).filter(CandidateProfile.user_id == current_user.id).first()
        if not cand:
            return []
        query = query.filter(InterviewSession.candidate_id == cand.id)

    sessions = query.order_by(InterviewSession.created_at.desc()).all()
    cands = {c.id: c.name for c in db.query(CandidateProfile).all()}
    return [
        {
            "id": s.id,
            "candidate_id": s.candidate_id,
            "candidate_name": cands.get(s.candidate_id, f"Candidate #{s.candidate_id}"),
            "status": s.status,
            "current_difficulty": s.current_difficulty,
            "turns_completed": sum(1 for t in s.turns if t.candidate_answer is not None),
            "max_turns": s.max_turns,
            "overall_score": s.overall_score,
            "created_at": s.created_at.isoformat(),
        }
        for s in sessions
    ]


@router.post("/start", status_code=status.HTTP_201_CREATED)
def start_interview(
    payload: InterviewStartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "candidate":
        cand = db.query(CandidateProfile).filter(CandidateProfile.user_id == current_user.id).first()
        if not cand:
            raise HTTPException(status_code=400, detail="Candidate profile not found.")
    else:
        if payload.candidate_id is not None:
            cand = db.query(CandidateProfile).filter(CandidateProfile.id == payload.candidate_id).first()
        else:
            cand = db.query(CandidateProfile).first()
        if not cand:
            raise HTTPException(status_code=404, detail="Candidate profile not found.")

    questions = db.query(Question).all()
    if not questions:
        raise HTTPException(status_code=500, detail="Question bank is empty.")

    first_q, reason, rag_hits = pick_initial_question(
        questions=questions,
        candidate=cand,
        target_domains=payload.target_domains,
        starting_difficulty=payload.starting_difficulty,
    )

    session = InterviewSession(
        candidate_id=cand.id,
        job_id=payload.job_id,
        status="active",
        current_difficulty=first_q.difficulty,
        max_turns=payload.max_turns,
        target_domains=payload.target_domains or sorted({first_q.domain}),
        skill_mastery={},
    )
    db.add(session)
    db.flush()

    first_turn = InterviewTurn(
        session_id=session.id,
        turn_index=1,
        question_id=first_q.question_id,
        question_text=first_q.question_text,
        domain=first_q.domain,
        difficulty=first_q.difficulty,
        is_follow_up=False,
        adaptation_reason=reason,
        rag_context=rag_hits,
    )
    db.add(first_turn)
    db.commit()
    db.refresh(session)
    return _serialize_session(session, cand)


@router.get("/{session_id}")
def get_interview(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    cand = db.query(CandidateProfile).filter(CandidateProfile.id == session.candidate_id).first()
    if current_user.role == "candidate" and cand and cand.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")
    return _serialize_session(session, cand)


@router.post("/{session_id}/answer")
async def submit_interview_answer(
    session_id: int,
    payload: InterviewAnswerRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    cand = db.query(CandidateProfile).filter(CandidateProfile.id == session.candidate_id).first()
    if current_user.role == "candidate" and cand and cand.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")
    if session.status == "completed":
        raise HTTPException(status_code=400, detail="Interview session is already completed.")

    pending_turn = next((t for t in session.turns if t.candidate_answer is None), None)
    if pending_turn is None:
        raise HTTPException(status_code=400, detail="No pending question in this interview session.")

    question = db.query(Question).filter(Question.question_id == pending_turn.question_id).first()
    if not question:
        raise HTTPException(status_code=404, detail="Underlying question record not found.")

    eval_res = hybrid_evaluator.evaluate(
        expected_answer=question.expected_answer_summary,
        candidate_answer=payload.answer,
        required_concepts=question.required_concepts or [],
    )
    eval_res = await combine_with_gemini(
        eval_res,
        question_text=question.question_text,
        expected_answer=question.expected_answer_summary,
        required_concepts=question.required_concepts or [],
        candidate_answer=payload.answer,
    )

    pending_turn.candidate_answer = payload.answer
    pending_turn.evaluator_model = eval_res["evaluator_model"]
    pending_turn.predicted_score = eval_res["predicted_score"]
    pending_turn.tfidf_similarity = eval_res["tfidf_similarity"]
    pending_turn.semantic_similarity = eval_res["semantic_similarity"]
    pending_turn.concept_coverage = eval_res["concept_coverage"]
    pending_turn.matched_concepts = eval_res["matched_concepts"]
    pending_turn.missing_concepts = eval_res["missing_concepts"]
    pending_turn.feedback = eval_res["feedback"]
    pending_turn.answered_at = datetime.now(timezone.utc)

    # Update domain skill mastery map
    mastery = dict(session.skill_mastery or {})
    dom_entry = mastery.get(pending_turn.domain, {"scores": [], "avg_score": 0.0, "count": 0})
    scores_list = list(dom_entry.get("scores", []))
    scores_list.append(eval_res["predicted_score"])
    mastery[pending_turn.domain] = {
        "scores": scores_list,
        "avg_score": round(sum(scores_list) / len(scores_list), 2),
        "count": len(scores_list),
    }
    session.skill_mastery = mastery

    answered_scores = [t.predicted_score for t in session.turns if t.predicted_score is not None]
    session.overall_score = round(sum(answered_scores) / len(answered_scores), 2) if answered_scores else None

    if len(session.turns) >= session.max_turns:
        session.status = "completed"
        session.completed_at = datetime.now(timezone.utc)
    else:
        all_questions = db.query(Question).all()
        next_spec = pick_next_turn(
            session=session,
            last_turn=pending_turn,
            last_question=question,
            last_eval=eval_res,
            all_questions=all_questions,
            candidate=cand,
        )
        session.current_difficulty = next_spec["next_difficulty"]
        db.add(
            InterviewTurn(
                session_id=session.id,
                turn_index=len(session.turns) + 1,
                question_id=next_spec["question_id"],
                question_text=next_spec["question_text"],
                domain=next_spec["domain"],
                difficulty=next_spec["difficulty"],
                is_follow_up=next_spec["is_follow_up"],
                adaptation_reason=next_spec["adaptation_reason"],
                rag_context=next_spec["rag_context"],
            )
        )

    db.commit()
    db.refresh(session)
    return _serialize_session(session, cand)
