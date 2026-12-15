"""Pre-caches sentence-transformers/all-MiniLM-L6-v2 during Render build."""
from app.ml.embedder import get_embedder


if __name__ == "__main__":
    embedder = get_embedder()
    _ = embedder.encode(["AURA warmup"], show_progress_bar=False)
    print("Pre-cached embedding model successfully.")
