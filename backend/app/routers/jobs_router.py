from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import CandidateProfile, Job, User
from app.schemas import JobCreate, JobOut, JobUpdate
from app.ml.job_matcher import job_matcher
from app.ml.rag_engine import rag_engine


router = APIRouter(prefix="/api/jobs", tags=["Jobs"])


@router.get("", response_model=list[JobOut])
def list_jobs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(Job).order_by(Job.created_at.desc()).all()


@router.post("", response_model=JobOut, status_code=status.HTTP_201_CREATED)
def create_job(
    payload: JobCreate,
    current_user: User = Depends(require_roles("admin", "recruiter")),
    db: Session = Depends(get_db),
):
    count = db.query(Job).count() + 1
    job = Job(
        job_code=f"JOB_{count:03d}",
        title=payload.title.strip(),
        department=payload.department.strip(),
        description=payload.description.strip(),
        required_skills=[s.strip().lower() for s in payload.required_skills if s.strip()],
        preferred_skills=[s.strip().lower() for s in payload.preferred_skills if s.strip()],
        experience_level=payload.experience_level.strip(),
        created_by_id=current_user.id,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


@router.patch("/{job_id}", response_model=JobOut)
def update_job(
    job_id: int,
    payload: JobUpdate,
    current_user: User = Depends(require_roles("admin", "recruiter")),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        if field in {"required_skills", "preferred_skills"} and value is not None:
            value = [s.strip().lower() for s in value if s.strip()]
        setattr(job, field, value)
    db.commit()
    db.refresh(job)
    return job


@router.get("/{job_id}/match-candidates")
def match_candidates(
    job_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    if current_user.role == "candidate":
        candidates = db.query(CandidateProfile).filter(CandidateProfile.user_id == current_user.id).all()
    else:
        candidates = db.query(CandidateProfile).all()

    job_dict = {
        "required_skills": job.required_skills,
        "preferred_skills": job.preferred_skills,
    }

    ranked = []
    for cand in candidates:
        cand_dict = {
            "id": cand.id,
            "candidate_code": cand.candidate_code,
            "name": cand.name,
            "skills": cand.skills,
            "projects": cand.projects,
            "experience": cand.experience,
            "certifications": cand.certifications,
            "extraction_warnings": cand.extraction_warnings,
        }
        res = job_matcher.score_candidate(cand_dict, job_dict)
        # Retrieve top RAG practical evidence for this job
        rag_hits = rag_engine.query(
            query_text=f"{job.title} {' '.join(job.required_skills)} {' '.join(job.preferred_skills)}",
            candidate_id=cand.id,
            source_type="resume",
            top_k=3,
        )
        res["rag_evidence"] = rag_hits
        ranked.append(res)

    ranked.sort(key=lambda r: r["screening_score"], reverse=True)
    for idx, r in enumerate(ranked, start=1):
        r["rank"] = idx

    return {
        "job": {
            "id": job.id,
            "job_code": job.job_code,
            "title": job.title,
            "required_skills": job.required_skills,
            "preferred_skills": job.preferred_skills,
        },
        "candidates": ranked,
    }
