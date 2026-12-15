"""Render Free build hook: intentionally does not preload ML models.

AURA uses a lightweight sklearn hashing encoder at runtime. The trained Random
Forest and TF-IDF artifacts are loaded lazily on the first evaluation request.
"""
if __name__ == "__main__":
    print("AURA lightweight build: skipped PyTorch/MiniLM model preloading.")
