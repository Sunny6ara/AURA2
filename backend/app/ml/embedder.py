"""Memory-light text encoder for Render's 512 MB free instances.

This encoder intentionally replaces local PyTorch/SentenceTransformer loading with
an offline hashing representation. It keeps the 384-dimensional vector contract
used by AURA's RAG store, but it is NOT MiniLM and must not be described as such.
"""
from functools import lru_cache
from typing import Iterable

import numpy as np
from sklearn.feature_extraction.text import HashingVectorizer


class LiteTextEncoder:
    dimension = 384

    def __init__(self) -> None:
        # Stateless hashing avoids fitting/vocabulary memory and network downloads.
        self._vectorizer = HashingVectorizer(
            n_features=self.dimension,
            alternate_sign=False,
            norm="l2",
            ngram_range=(1, 2),
            analyzer="word",
            token_pattern=r"(?u)\b\w+\b",
            lowercase=True,
        )

    def encode(
        self,
        sentences: str | Iterable[str],
        convert_to_numpy: bool = True,
        normalize_embeddings: bool = True,
        show_progress_bar: bool = False,
        **_kwargs,
    ) -> np.ndarray:
        del convert_to_numpy, normalize_embeddings, show_progress_bar
        texts = [sentences] if isinstance(sentences, str) else list(sentences)
        matrix = self._vectorizer.transform(texts)
        return matrix.toarray().astype(np.float32, copy=False)


@lru_cache(maxsize=1)
def get_embedder() -> LiteTextEncoder:
    """Return one shared, CPU-only encoder with no model download or torch runtime."""
    return LiteTextEncoder()


def embedding_backend_name() -> str:
    return "sklearn-hashing-384 (memory-light lexical representation)"
