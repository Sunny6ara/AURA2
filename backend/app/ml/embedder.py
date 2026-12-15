from functools import lru_cache
from sentence_transformers import SentenceTransformer

from app.config import settings


@lru_cache(maxsize=1)
def get_embedder() -> SentenceTransformer:
    """
    Shared singleton SentenceTransformer instance across hybrid_evaluator,
    job_matcher, and rag_engine to avoid loading duplicate model weights in RAM.
    """
    return SentenceTransformer(settings.aura_embedding_model)
