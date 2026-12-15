from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers import (
    assessments_router,
    auth_router,
    candidates_router,
    dashboard_router,
    interview_router,
    jobs_router,
    rag_router,
    reports_router,
    research_router,
)
from app.seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="AURA — Adaptive Unified Recruitment and Assessment API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"^https?://((localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?|[a-z0-9-]+\.onrender\.com)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(dashboard_router.router)
app.include_router(candidates_router.router)
app.include_router(jobs_router.router)
app.include_router(assessments_router.router)
app.include_router(interview_router.router)
app.include_router(rag_router.router)
app.include_router(research_router.router)
app.include_router(reports_router.router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "aura-backend",
        "qwen_endpoint_configured": bool(settings.aura_qwen_endpoint.strip()),
    }
