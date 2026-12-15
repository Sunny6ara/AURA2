import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent


def _resolve_database_url(explicit_url: str, data_dir: Path) -> str:
    raw = (
        explicit_url.strip()
        or os.environ.get("DATABASE_URL", "").strip()
    )
    if raw:
        if raw.startswith("postgres://"):
            return raw.replace("postgres://", "postgresql+psycopg://", 1)
        if raw.startswith("postgresql://") and "+psycopg" not in raw:
            return raw.replace("postgresql://", "postgresql+psycopg://", 1)
        return raw
    return f"sqlite:///{(data_dir / 'aura.db').as_posix()}"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    aura_env: str = "development"
    aura_secret_key: str = "dev-aura-local-secret-key-change-in-production"
    aura_access_token_expire_minutes: int = 720
    aura_data_dir: str = ""
    aura_database_url: str = ""
    aura_cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    aura_embedding_model: str = "sklearn-hashing-384 (memory-light lexical representation)"
    aura_qwen_endpoint: str = ""

    @property
    def data_root(self) -> Path:
        if self.aura_data_dir.strip():
            path = Path(self.aura_data_dir.strip())
            path.mkdir(parents=True, exist_ok=True)
            return path
        return BACKEND_DIR

    @property
    def database_url(self) -> str:
        return _resolve_database_url(self.aura_database_url, self.data_root)

    @property
    def datasets_dir(self) -> Path:
        return PROJECT_ROOT / "datasets"

    @property
    def models_dir(self) -> Path:
        return PROJECT_ROOT / "models"

    @property
    def results_dir(self) -> Path:
        return PROJECT_ROOT / "results"

    @property
    def uploads_dir(self) -> Path:
        path = self.data_root / "uploads" / "resumes"
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def vector_store_dir(self) -> Path:
        path = self.data_root / "vector_store"
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.aura_cors_origins.split(",") if o.strip()]


settings = Settings()
