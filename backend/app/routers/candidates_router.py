import re
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import CandidateProfile, User
from app.schemas import CandidateProfileOut
from app.ml.rag_engine import rag_engine
from app.ml.resume_parser import parse_resume_pdf


router = APIRouter(prefix="/api/candidates", tags=["Candidates"])


def _safe_filename(name: str) -> str:
    clean = re.sub(r"[^A-Za-z0-9._-]+", "_", Path(name).name)
    return f"{uuid.uuid4().hex[:8]}_{clean}"


@router.get("", response_model=list[CandidateProfileOut])
def list_candidates(
    search: Optional[str] = Query(default=None),
    skill: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(CandidateProfile)
    if current_user.role == "candidate":
        query = query.filter(CandidateProfile.user_id == current_user.id)

    items = query.order_by(CandidateProfile.created_at.desc()).all()
    if search:
        s = search.lower()
        items = [
            c
            for c in items
            if s in (c.name or "").lower()
            or s in (c.email or "").lower()
            or s in (c.candidate_code or "").lower()
            or any(s in sk.lower() for sk in (c.skills or []))
        ]
    if skill:
        sk_l = skill.lower()
        items = [c for c in items if any(sk_l == sk.lower() for sk in (c.skills or []))]
    return items


@router.get("/{candidate_id}", response_model=CandidateProfileOut)
def get_candidate(
    candidate_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cand = db.query(CandidateProfile).filter(CandidateProfile.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate profile not found.")
    if current_user.role == "candidate" and cand.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied to another candidate's profile.")
    return cand


@router.post("/upload-resume", response_model=CandidateProfileOut)
async def upload_resume(
    file: UploadFile = File(...),
    candidate_id: Optional[int] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF resume uploads (.pdf) are supported.")

    contents = await file.read()
    if not contents or len(contents) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="PDF file must be non-empty and under 10 MB.")

    saved_name = _safe_filename(file.filename)
    dest = settings.uploads_dir / saved_name
    dest.write_bytes(contents)

    try:
        parsed = parse_resume_pdf(dest, fallback_name=current_user.full_name if current_user.role == "candidate" else None)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Failed to parse PDF resume: {exc}")

    target: CandidateProfile | None = None
    if current_user.role == "candidate":
        target = db.query(CandidateProfile).filter(CandidateProfile.user_id == current_user.id).first()
    elif candidate_id is not None:
        target = db.query(CandidateProfile).filter(CandidateProfile.id == candidate_id).first()
        if not target:
            raise HTTPException(status_code=404, detail="Target candidate profile not found.")

    if target is None:
        next_num = db.query(CandidateProfile).count() + 1
        target = CandidateProfile(
            candidate_code=f"CAND_{next_num:03d}",
            user_id=current_user.id if current_user.role == "candidate" else None,
            name=parsed["name"],
            email=parsed["email"] or (current_user.email if current_user.role == "candidate" else None),
            phone=parsed["phone"],
            source_resume=file.filename,
            resume_path=str(dest),
            raw_text=parsed["raw_text"],
            cleaned_text=parsed["cleaned_text"],
            education=parsed["education"],
            skills=parsed["skills"],
            programming_languages=parsed["programming_languages"],
            experience=parsed["experience"],
            projects=parsed["projects"],
            certifications=parsed["certifications"],
            expertise_areas=parsed["expertise_areas"],
            extraction_warnings=parsed["extraction_warnings"],
            data_origin="uploaded",
        )
        db.add(target)
    else:
        target.name = parsed["name"] or target.name
        target.email = parsed["email"] or target.email
        target.phone = parsed["phone"] or target.phone
        target.source_resume = file.filename
        target.resume_path = str(dest)
        target.raw_text = parsed["raw_text"]
        target.cleaned_text = parsed["cleaned_text"]
        target.education = parsed["education"]
        target.skills = parsed["skills"]
        target.programming_languages = parsed["programming_languages"]
        target.experience = parsed["experience"]
        target.projects = parsed["projects"]
        target.certifications = parsed["certifications"]
        target.expertise_areas = parsed["expertise_areas"]
        target.extraction_warnings = parsed["extraction_warnings"]
        target.data_origin = "uploaded"

    db.commit()
    db.refresh(target)

    # Index extracted sections in persistent RAG vector store
    rag_engine.index_candidate_chunks(
        {
            "id": target.id,
            "name": target.name,
            "education": target.education,
            "skills": target.skills,
            "experience": target.experience,
            "projects": target.projects,
            "certifications": target.certifications,
        }
    )

    return target
