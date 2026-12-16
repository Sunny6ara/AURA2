import random
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import (
    AssessmentResponse,
    AssessmentSession,
    CandidateProfile,
    Question,
    User,
)
from app.schemas import AnswerSubmitRequest, AssessmentCreate
from app.ml.hybrid_evaluator import hybrid_evaluator
from app.ml.qwen_adapter import evaluate_with_qwen_endpoint
from app.ml.gemini_evaluator import combine_with_gemini


router = APIRouter(prefix="/api", tags=["Assessments & Questions"])


@router.get("/questions/summary")
def question_bank_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Returns domain and difficulty counts without exposing question texts."""
    rows = db.query(Question.domain, Question.difficulty).all()
    domains: dict[str, int] = {}
    difficulties: dict[str, int] = {}
    for dom, diff in rows:
        domains[dom] = domains.get(dom, 0) + 1
        difficulties[diff] = difficulties.get(diff, 0) + 1
    return {
        "total_questions": len(rows),
        "domains": [{"domain": k, "count": v} for k, v in sorted(domains.items(), key=lambda x: x[1], reverse=True)],
        "difficulties": difficulties,
    }


@router.get("/questions")
def list_questions(
    domain: Optional[str] = Query(default=None),
    difficulty: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    current_user: User = Depends(require_roles("admin", "recruiter")),
    db: Session = Depends(get_db),
):
    query = db.query(Question)
    if domain and domain != "all":
        query = query.filter(Question.domain == domain)
    if difficulty and difficulty != "all":
        query = query.filter(Question.difficulty == difficulty)

    rows = query.order_by(Question.question_id).all()
    if search:
        s = search.lower()
        rows = [
            q
            for q in rows
            if s in q.question_text.lower()
            or s in q.topic.lower()
            or s in q.domain.lower()
            or any(s in c.lower() for c in (q.concepts or []))
        ]

    # Hide expected answer from candidates unless recruiter/admin
    is_staff = current_user.role in ("admin", "recruiter")
    return [
        {
            "id": q.id,
            "question_id": q.question_id,
            "question_text": q.question_text,
            "domain": q.domain,
            "topic": q.topic,
            "difficulty": q.difficulty,
            "concepts": q.concepts,
            "required_concepts": q.required_concepts,
            "skills": q.skills,
            "split_tag": q.split_tag,
            "expected_answer_summary": q.expected_answer_summary if is_staff else None,
        }
        for q in rows
    ]


@router.get("/assessments")
def list_assessments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(AssessmentSession)
    if current_user.role == "candidate":
        cand = db.query(CandidateProfile).filter(CandidateProfile.user_id == current_user.id).first()
        if not cand:
            return []
        query = query.filter(AssessmentSession.candidate_id == cand.id)

    sessions = query.order_by(AssessmentSession.created_at.desc()).all()
    cands = {c.id: c.name for c in db.query(CandidateProfile).all()}
    return [
        {
            "id": s.id,
            "title": s.title,
            "candidate_id": s.candidate_id,
            "candidate_name": cands.get(s.candidate_id, f"Candidate #{s.candidate_id}"),
            "job_id": s.job_id,
            "domains": s.domains,
            "difficulty": s.difficulty,
            "question_count": len(s.question_ids or []),
            "answered_count": len(s.responses),
            "status": s.status,
            "overall_score": s.overall_score,
            "created_at": s.created_at.isoformat(),
        }
        for s in sessions
    ]


@router.post("/assessments", status_code=status.HTTP_201_CREATED)
def create_assessment(
    payload: AssessmentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "candidate":
        cand = db.query(CandidateProfile).filter(CandidateProfile.user_id == current_user.id).first()
        if not cand:
            raise HTTPException(status_code=400, detail="Candidate profile not found for this user.")
        target_candidate_id = cand.id
    else:
        if payload.candidate_id is None:
            cand = db.query(CandidateProfile).first()
        else:
            cand = db.query(CandidateProfile).filter(CandidateProfile.id == payload.candidate_id).first()
        if not cand:
            raise HTTPException(status_code=404, detail="Target candidate not found.")
        target_candidate_id = cand.id

    query = db.query(Question)
    if payload.domains:
        query = query.filter(Question.domain.in_(payload.domains))
    if payload.difficulty != "mixed":
        query = query.filter(Question.difficulty == payload.difficulty)

    pool = query.all()
    if not pool:
        pool = db.query(Question).all()

    # Prefer questions the candidate has not seen in prior assessments, sampled dynamically
    prior_sessions = (
        db.query(AssessmentSession)
        .filter(AssessmentSession.candidate_id == target_candidate_id)
        .all()
    )
    seen_qids = {qid for s in prior_sessions for qid in (s.question_ids or [])}
    unseen_pool = [q for q in pool if q.question_id not in seen_qids]

    if len(unseen_pool) >= payload.question_count:
        selected = random.sample(unseen_pool, payload.question_count)
    else:
        remaining = [q for q in pool if q.question_id in seen_qids]
        needed = min(len(remaining), payload.question_count - len(unseen_pool))
        selected = list(unseen_pool) + (random.sample(remaining, needed) if needed > 0 else [])
        random.shuffle(selected)
    session = AssessmentSession(
        candidate_id=target_candidate_id,
        job_id=payload.job_id,
        title=payload.title.strip(),
        domains=payload.domains or sorted({q.domain for q in selected}),
        difficulty=payload.difficulty,
        question_ids=[q.question_id for q in selected],
        status="in_progress",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return get_assessment_detail(session.id, current_user, db)


@router.get("/assessments/{session_id}")
def get_assessment_detail(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = db.query(AssessmentSession).filter(AssessmentSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Assessment session not found.")

    cand = db.query(CandidateProfile).filter(CandidateProfile.id == session.candidate_id).first()
    if current_user.role == "candidate" and cand and cand.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    q_map = {q.question_id: q for q in db.query(Question).filter(Question.question_id.in_(session.question_ids)).all()}
    resp_map = {r.question_id: r for r in session.responses}

    questions_out = []
    for qid in session.question_ids:
        q = q_map.get(qid)
        if not q:
            continue
        r = resp_map.get(qid)
        questions_out.append(
            {
                "question_id": q.question_id,
                "question_text": q.question_text,
                "domain": q.domain,
                "topic": q.topic,
                "difficulty": q.difficulty,
                "concepts": q.concepts,
                "response": (
                    {
                        "id": r.id,
                        "candidate_answer": r.candidate_answer,
                        "evaluator_model": r.evaluator_model,
                        "predicted_score": r.predicted_score,
                        "tfidf_similarity": r.tfidf_similarity,
                        "semantic_similarity": r.semantic_similarity,
                        "concept_coverage": r.concept_coverage,
                        "answer_length": r.answer_length,
                        "matched_concepts": r.matched_concepts,
                        "missing_concepts": r.missing_concepts,
                        "dimension_scores": r.dimension_scores,
                        "feedback": r.feedback,
                    }
                    if r
                    else None
                ),
            }
        )

    return {
        "id": session.id,
        "title": session.title,
        "candidate_id": session.candidate_id,
        "candidate_name": cand.name if cand else "Candidate",
        "domains": session.domains,
        "difficulty": session.difficulty,
        "status": session.status,
        "overall_score": session.overall_score,
        "answered_count": len(resp_map),
        "question_count": len(questions_out),
        "created_at": session.created_at.isoformat(),
        "questions": questions_out,
    }


@router.post("/assessments/{session_id}/submit")
async def submit_answer(
    session_id: int,
    payload: AnswerSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = db.query(AssessmentSession).filter(AssessmentSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Assessment session not found.")

    cand = db.query(CandidateProfile).filter(CandidateProfile.id == session.candidate_id).first()
    if current_user.role == "candidate" and cand and cand.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    if payload.question_id not in session.question_ids:
        raise HTTPException(status_code=400, detail="Question does not belong to this assessment.")

    question = db.query(Question).filter(Question.question_id == payload.question_id).first()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found.")

    # Always run the real Hybrid Random Forest model for feature extraction + baseline score
    eval_result = hybrid_evaluator.evaluate(
        expected_answer=question.expected_answer_summary,
        candidate_answer=payload.candidate_answer,
        required_concepts=question.required_concepts or [],
    )
    eval_result = await combine_with_gemini(
        eval_result,
        question_text=question.question_text,
        expected_answer=question.expected_answer_summary,
        required_concepts=question.required_concepts or [],
        candidate_answer=payload.candidate_answer,
    )

    # Optionally run Qwen3-4B-Instruct if an external GPU endpoint is configured
    if payload.use_qwen_if_configured:
        qwen_res = await evaluate_with_qwen_endpoint(
            question_text=question.question_text,
            expected_answer=question.expected_answer_summary,
            required_concepts=question.required_concepts or [],
            candidate_answer=payload.candidate_answer,
        )
        if qwen_res is not None:
            eval_result["evaluator_model"] = qwen_res["evaluator_model"]
            eval_result["predicted_score"] = qwen_res["predicted_score"]
            eval_result["dimension_scores"] = qwen_res["dimension_scores"]
            eval_result["feedback"] = qwen_res["feedback"]

    existing = (
        db.query(AssessmentResponse)
        .filter(
            AssessmentResponse.session_id == session.id,
            AssessmentResponse.question_id == question.question_id,
        )
        .first()
    )
    if existing:
        existing.candidate_answer = payload.candidate_answer
        existing.evaluator_model = eval_result["evaluator_model"]
        existing.predicted_score = eval_result["predicted_score"]
        existing.tfidf_similarity = eval_result["tfidf_similarity"]
        existing.semantic_similarity = eval_result["semantic_similarity"]
        existing.concept_coverage = eval_result["concept_coverage"]
        existing.answer_length = eval_result["answer_length"]
        existing.matched_concepts = eval_result["matched_concepts"]
        existing.missing_concepts = eval_result["missing_concepts"]
        existing.dimension_scores = eval_result["dimension_scores"]
        existing.feedback = eval_result["feedback"]
    else:
        db.add(
            AssessmentResponse(
                session_id=session.id,
                question_id=question.question_id,
                candidate_answer=payload.candidate_answer,
                evaluator_model=eval_result["evaluator_model"],
                predicted_score=eval_result["predicted_score"],
                tfidf_similarity=eval_result["tfidf_similarity"],
                semantic_similarity=eval_result["semantic_similarity"] ,
                concept_coverage=eval_result["concept_coverage"],
                answer_length=eval_result["answer_length"],
                matched_concepts=eval_result["matched_concepts"],
                missing_concepts=eval_result["missing_concepts"],
                dimension_scores=eval_result["dimension_scores"],
                feedback=eval_result["feedback"],
            )
        )

    db.flush()
    all_resps = db.query(AssessmentResponse).filter(AssessmentResponse.session_id == session.id).all()
    if all_resps:
        session.overall_score = round(sum(r.predicted_score for r in all_resps) / len(all_resps), 2)
    if len(all_resps) >= len(session.question_ids):
        session.status = "completed"
        session.completed_at = datetime.now(timezone.utc)

    db.commit()
    return {
        "evaluation": eval_result,
        "session_status": session.status,
        "session_overall_score": session.overall_score,
        "answered_count": len(all_resps),
        "question_count": len(session.question_ids),
    }
