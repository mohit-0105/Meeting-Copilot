import re
from typing import Dict, List

import numpy as np
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import Normalizer


class SemanticRetriever:
    """
    Hybrid Semantic Vector Retriever using TF-IDF + Latent Semantic Analysis
    (TruncatedSVD dimensionality reduction + L2 normalization) and Cosine Similarity.
    """

    def __init__(self, n_components: int = 32):
        self.n_components = n_components

    def search(self, query: str, corpus_segments: List[dict], top_k: int = 15) -> List[Dict]:
        if not query or not query.strip() or not corpus_segments:
            return []

        texts = [seg.get("text", "") for seg in corpus_segments]
        non_empty_indices = [i for i, t in enumerate(texts) if t.strip()]
        if not non_empty_indices:
            return []

        valid_segments = [corpus_segments[i] for i in non_empty_indices]
        valid_texts = [texts[i] for i in non_empty_indices]

        vectorizer = TfidfVectorizer(
            ngram_range=(1, 2),
            stop_words="english",
            sublinear_tf=True,
        )
        try:
            tfidf_matrix = vectorizer.fit_transform(valid_texts)
            query_tfidf = vectorizer.transform([query])
        except ValueError:
            # All tokens were stop words or empty vocabulary
            return []

        # Direct TF-IDF cosine similarity
        tfidf_sims = cosine_similarity(query_tfidf, tfidf_matrix).flatten()

        # Dense LSA semantic similarity via TruncatedSVD when corpus has enough dimensions
        n_samples, n_features = tfidf_matrix.shape
        k_dim = min(self.n_components, n_samples - 1, n_features - 1)
        if k_dim >= 2:
            svd = make_pipeline(TruncatedSVD(n_components=k_dim, random_state=42), Normalizer(copy=False))
            doc_embeddings = svd.fit_transform(tfidf_matrix)
            query_embedding = svd.transform(query_tfidf)
            lsa_sims = cosine_similarity(query_embedding, doc_embeddings).flatten()
            semantic_scores = 0.6 * lsa_sims + 0.4 * tfidf_sims
        else:
            semantic_scores = tfidf_sims

        # Lexical exact-term overlap boost for short keyword queries
        q_terms = set(re.findall(r"\b[a-zA-Z0-9]{2,}\b", query.lower()))
        results: List[Dict] = []
        for idx, seg in enumerate(valid_segments):
            sem_score = float(max(0.0, semantic_scores[idx]))
            text_lower = seg.get("text", "").lower()
            exact_hits = sum(1 for t in q_terms if t in text_lower)
            lexical_boost = 0.15 * exact_hits

            combined_score = sem_score + lexical_boost
            if combined_score > 0.05:
                item = dict(seg)
                item["relevance_score"] = round(combined_score, 4)
                results.append(item)

        results.sort(key=lambda x: x["relevance_score"], reverse=True)
        return results[:top_k]


semantic_retriever = SemanticRetriever()
