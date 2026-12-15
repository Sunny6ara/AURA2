from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_roles
from app.config import settings
from app.database import get_db
from app.models import (
    AssessmentResponse,
    AssessmentSession,
    CandidateProfile,
    InterviewSession,
    InterviewTurn,
    Job,
    Question,
    User,
)
from app.ml.job_matcher import job_matcher
from app.ml.rag_engine import rag_engine
from app.ml.report_generator import build_candidate_report


router = APIRouter(prefix="/api", tags=["Dashboard & Admin"])


def _domain_distribution(db: Session) -> list[dict]:
    domain_counts: dict[str, int] = {}
    for q in db.query(Question).all():
        domain_counts[q.domain] = domain_counts.get(q.domain, 0) + 1
    return [
        {"domain": k, "count": v}
        for k, v in sorted(domain_counts.items(), key=lambda x: x[1], reverse=True)
    ]


@router.get("/dashboard/overview")
def get_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    open_jobs_list = db.query(Job).filter(Job.status == "open").order_by(Job.created_at.desc()).all()
    total_questions = db.query(Question).count()
    domain_dist = _domain_distribution(db)

    # =========================================================================
    # 1. CANDIDATE / STUDENT PROFILE DASHBOARD (Strictly isolated to own data)
    # =========================================================================
    if current_user.role == "candidate":
        cand = db.query(CandidateProfile).filter(CandidateProfile.user_id == current_user.id).first()
        if not cand:
            return {
                "user_role": "candidate",
                "profile": None,
                "kpis": {
                    "skills_count": 0,
                    "open_jobs": len(open_jobs_list),
                    "assessments_count": 0,
                    "interviews_count": 0,
                    "evaluated_answers_count": 0,
                    "average_ml_score_5": None,
                },
                "readiness": {
                    "has_resume": False,
                    "has_assessment": False,
                    "has_interview": False,
                    "has_evaluated_score": False,
                    "completion_pct": 0,
                },
                "skill_breakdown": [],
                "strengths": [],
                "weaknesses": [],
                "job_matches": [],
                "rag_index": rag_engine.stats(candidate_id=-1),
                "recent_assessments": [],
                "recent_interviews": [],
            }

        report = build_candidate_report(db, cand)
        my_assessments = (
            db.query(AssessmentSession)
            .filter(AssessmentSession.candidate_id == cand.id)
            .order_by(AssessmentSession.created_at.desc())
            .limit(5)
            .all()
        )
        my_interviews = (
            db.query(InterviewSession)
            .filter(InterviewSession.candidate_id == cand.id)
            .order_by(InterviewSession.created_at.desc())
            .limit(5)
            .all()
        )

        has_resume = bool(cand.source_resume or (cand.skills and len(cand.skills) > 0))
        has_assessment = report["assessments_count"] > 0
        has_interview = report["interviews_count"] > 0
        has_eval = report["total_evaluated_responses"] > 0
        steps_done = sum([has_resume, has_assessment, has_interview, has_eval])

        return {
            "user_role": "candidate",
            "profile": {
                "id": cand.id,
                "candidate_code": cand.candidate_code,
                "name": cand.name,
                "email": cand.email,
                "source_resume": cand.source_resume,
                "skills": cand.skills or [],
                "expertise_areas": cand.expertise_areas or [],
                "extraction_warnings": cand.extraction_warnings or [],
            },
            "kpis": {
                "skills_count": len(cand.skills or []),
                "open_jobs": len(open_jobs_list),
                "assessments_count": report["assessments_count"],
                "interviews_count": report["interviews_count"],
                "evaluated_answers_count": report["total_evaluated_responses"],
                "average_ml_score_5": report["overall_score_5"],
            },
            "readiness": {
                "has_resume": has_resume,
                "has_assessment": has_assessment,
                "has_interview": has_interview,
                "has_evaluated_score": has_eval,
                "completion_pct": int((steps_done / 4) * 100),
            },
            "skill_breakdown": report["skill_breakdown"],
            "strengths": report["strengths"],
            "weaknesses": report["weaknesses"],
            "job_skill_gaps": report["job_skill_gaps"],
            "job_matches": report["job_matches"],
            "rag_index": rag_engine.stats(candidate_id=cand.id),
            "recent_assessments": [
                {
                    "id": a.id,
                    "title": a.title,
                    "candidate_id": a.candidate_id,
                    "status": a.status,
                    "overall_score": a.overall_score,
                    "created_at": a.created_at.isoformat(),
                }
                for a in my_assessments
            ],
            "recent_interviews": [
                {
                    "id": iv.id,
                    "candidate_id": iv.candidate_id,
                    "status": iv.status,
                    "current_difficulty": iv.current_difficulty,
                    "overall_score": iv.overall_score,
                    "created_at": iv.created_at.isoformat(),
                }
                for iv in my_interviews
            ],
        }

    # =========================================================================
    # 2. RECRUITER & ADMIN SHARED METRICS
    # =========================================================================
    all_candidates = db.query(CandidateProfile).order_by(CandidateProfile.created_at.desc()).all()
    cand_map = {c.id: c for c in all_candidates}
    total_assessments = db.query(AssessmentSession).count()
    total_interviews = db.query(InterviewSession).count()
    responses = db.query(AssessmentResponse).all()
    iv_turns = db.query(InterviewTurn).filter(InterviewTurn.predicted_score.isnot(None)).all()

    all_scores = [r.predicted_score for r in responses] + [t.predicted_score for t in iv_turns if t.predicted_score is not None]
    avg_score = round(sum(all_scores) / len(all_scores), 2) if all_scores else None

    recent_assessments = (
        db.query(AssessmentSession)
        .order_by(AssessmentSession.created_at.desc())
        .limit(6)
        .all()
    )
    recent_interviews = (
        db.query(InterviewSession)
        .order_by(InterviewSession.created_at.desc())
        .limit(6)
        .all()
    )

    recent_assessments_out = [
        {
            "id": a.id,
            "title": a.title,
            "candidate_id": a.candidate_id,
            "candidate_name": cand_map[a.candidate_id].name if a.candidate_id in cand_map else f"Candidate #{a.candidate_id}",
            "status": a.status,
            "overall_score": a.overall_score,
            "created_at": a.created_at.isoformat(),
        }
        for a in recent_assessments
    ]
    recent_interviews_out = [
        {
            "id": iv.id,
            "candidate_id": iv.candidate_id,
            "candidate_name": cand_map[iv.candidate_id].name if iv.candidate_id in cand_map else f"Candidate #{iv.candidate_id}",
            "status": iv.status,
            "current_difficulty": iv.current_difficulty,
            "overall_score": iv.overall_score,
            "created_at": iv.created_at.isoformat(),
        }
        for iv in recent_interviews
    ]

    # Top candidates matched against primary open job (or general profile readiness)
    primary_job = open_jobs_list[0] if open_jobs_list else None
    top_matches = []
    if primary_job:
        job_dict = {
            "required_skills": primary_job.required_skills,
            "preferred_skills": primary_job.preferred_skills,
        }
        for c in all_candidates:
            cand_dict = {
                "id": c.id,
                "candidate_code": c.candidate_code,
                "name": c.name,
                "skills": c.skills,
                "projects": c.projects,
                "experience": c.experience,
                "certifications": c.certifications,
                "extraction_warnings": c.extraction_warnings,
            }
            sc = job_matcher.score_candidate(cand_dict, job_dict)
            c_resps = db.query(AssessmentResponse).join(AssessmentSession).filter(AssessmentSession.candidate_id == c.id).all()
            c_avg = round(sum(r.predicted_score for r in c_resps) / len(c_resps), 2) if c_resps else None
            top_matches.append(
                {
                    "candidate_id": c.id,
                    "candidate_code": c.candidate_code,
                    "candidate_name": c.name,
                    "screening_score": sc["screening_score"],
                    "required_skills_score": sc["required_skills_score"],
                    "assessment_avg_5": c_avg,
                    "skills_count": len(c.skills or []),
                    "missing_required_skills": sc["missing_required_skills"],
                }
            )
        top_matches.sort(key=lambda x: x["screening_score"], reverse=True)

    # Top skill supply counts across candidate pool
    skill_freq: dict[str, int] = {}
    for c in all_candidates:
        for s in (c.skills or []):
            skill_freq[s] = skill_freq.get(s, 0) + 1
    top_skills = [
        {"skill": k, "candidates": v}
        for k, v in sorted(skill_freq.items(), key=lambda x: x[1], reverse=True)[:10]
    ]

    if current_user.role == "recruiter":
        return {
            "user_role": "recruiter",
            "kpis": {
                "total_candidates": len(all_candidates),
                "open_jobs": len(open_jobs_list),
                "question_bank_size": total_questions,
                "assessments_count": total_assessments,
                "interviews_count": total_interviews,
                "evaluated_answers_count": len(all_scores),
                "average_ml_score_5": avg_score,
            },
            "primary_job": {
                "id": primary_job.id,
                "job_code": primary_job.job_code,
                "title": primary_job.title,
            } if primary_job else None,
            "top_candidates": top_matches[:8],
            "top_skills": top_skills,
            "domain_distribution": domain_dist,
            "rag_index": rag_engine.stats(),
            "recent_assessments": recent_assessments_out,
            "recent_interviews": recent_interviews_out,
        }

    # =========================================================================
    # 3. ADMIN GOVERNANCE DASHBOARD
    # =========================================================================
    all_users = db.query(User).order_by(User.created_at.desc()).all()
    role_counts = {"admin": 0, "recruiter": 0, "candidate": 0}
    for u in all_users:
        role_counts[u.role] = role_counts.get(u.role, 0) + 1

    seed_count = sum(1 for c in all_candidates if c.data_origin == "seed_research")
    uploaded_count = len(all_candidates) - seed_count

    return {
        "user_role": "admin",
        "kpis": {
            "total_users": len(all_users),
            "total_candidates": len(all_candidates),
            "open_jobs": len(open_jobs_list),
            "question_bank_size": total_questions,
            "assessments_count": total_assessments,
            "interviews_count": total_interviews,
            "evaluated_answers_count": len(all_scores),
            "average_ml_score_5": avg_score,
        },
        "user_breakdown": role_counts,
        "candidate_origin_breakdown": {
            "seed_research": seed_count,
            "live_uploaded_or_registered": uploaded_count,
        },
        "system_health": {
            "hybrid_rf_status": "Active (CPU · hybrid_evaluator_tuned.pkl / best_hyperparameters.json)",
            "embedding_model": settings.aura_embedding_model,
            "qwen_endpoint_configured": bool(settings.aura_qwen_endpoint.strip()),
            "database_engine": (
                "PostgreSQL (SQLAlchemy ORM)"
                if settings.database_url.startswith("postgresql")
                else "SQLite (SQLAlchemy ORM)"
            ),
        },
        "users": [
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "role": u.role,
                "is_active": u.is_active,
                "candidate_id": u.candidate_profile.id if u.candidate_profile else None,
                "created_at": u.created_at.isoformat(),
            }
            for u in all_users
        ],
        "top_candidates": top_matches[:6],
        "domain_distribution": domain_dist,
        "rag_index": rag_engine.stats(),
        "recent_assessments": recent_assessments_out,
        "recent_interviews": recent_interviews_out,
    }


@router.get("/admin/users")
def list_users(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "role": u.role,
            "is_active": u.is_active,
            "candidate_id": u.candidate_profile.id if u.candidate_profile else None,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.patch("/admin/users/{user_id}/toggle-active")
def toggle_user_active(
    user_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own admin account.")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    user.is_active = not user.is_active
    db.commit()
    return {"id": user.id, "is_active": user.is_active}
