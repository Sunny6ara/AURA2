from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import CandidateProfile, User
from app.ml.report_generator import build_candidate_report, render_report_pdf


router = APIRouter(prefix="/api/reports", tags=["Reports"])


@router.get("/candidate/{candidate_id}")
def get_candidate_report(
    candidate_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cand = db.query(CandidateProfile).filter(CandidateProfile.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate profile not found.")
    if current_user.role == "candidate" and cand.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")
    return build_candidate_report(db, cand)


@router.get("/candidate/{candidate_id}/pdf")
def download_candidate_report_pdf(
    candidate_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cand = db.query(CandidateProfile).filter(CandidateProfile.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate profile not found.")
    if current_user.role == "candidate" and cand.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    report = build_candidate_report(db, cand)
    pdf_bytes = render_report_pdf(report)
    filename = f"AURA_Report_{cand.candidate_code}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
