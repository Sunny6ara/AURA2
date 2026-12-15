from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import CandidateProfile, User
from app.schemas import RagQueryRequest
from app.ml.rag_engine import rag_engine


router = APIRouter(prefix="/api/rag", tags=["RAG"])


@router.get("/stats")
def rag_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "candidate":
        cand = db.query(CandidateProfile).filter(CandidateProfile.user_id == current_user.id).first()
        return rag_engine.stats(candidate_id=cand.id if cand else -1)
    return rag_engine.stats()


@router.post("/query")
def rag_query(
    payload: RagQueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target_candidate_id = payload.candidate_id
    if current_user.role == "candidate":
        cand = db.query(CandidateProfile).filter(CandidateProfile.user_id == current_user.id).first()
        target_candidate_id = cand.id if cand else -1

    results = rag_engine.query(
        query_text=payload.query,
        candidate_id=target_candidate_id,
        source_type=payload.source_type,
        top_k=payload.top_k,
    )
    return {
        "query": payload.query,
        "embedding_model": "sklearn-hashing-384 (lexical retrieval; not MiniLM)",
        "results": results,
    }
