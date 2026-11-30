import re
from typing import List

import numpy as np
from sklearn.decomposition import NMF
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


class TextRankSummarizer:
    """
    Unsupervised graph-based extractive summarizer (TextRank).
    Builds a TF-IDF cosine similarity graph over transcript sentences and
    runs Power Iteration (PageRank) to rank the most central utterances.
    """

    def summarize(self, segments: List[dict], top_k: int = 4, damping: float = 0.85) -> List[str]:
        valid = [
            (s.get("speaker", "Speaker"), s.get("text", "").strip())
            for s in segments
            if s.get("text", "").strip()
        ]
        if not valid:
            return []
        if len(valid) <= top_k:
            return [f"{spk}: {txt}" for spk, txt in valid]

        texts = [txt for _, txt in valid]
        vectorizer = TfidfVectorizer(stop_words="english")
        try:
            tfidf = vectorizer.fit_transform(texts)
        except ValueError:
            return [f"{spk}: {txt}" for spk, txt in valid[:top_k]]

        sim_matrix = cosine_similarity(tfidf)
        np.fill_diagonal(sim_matrix, 0.0)

        # Row-normalize to form stochastic transition matrix
        row_sums = sim_matrix.sum(axis=1, keepdims=True)
        n = len(valid)
        transition = np.divide(sim_matrix, row_sums, out=np.full_like(sim_matrix, 1.0 / n), where=row_sums != 0)

        # Power iteration
        scores = np.ones(n) / n
        teleport = (1.0 - damping) / n
        for _ in range(30):
            new_scores = teleport + damping * transition.T.dot(scores)
            if np.linalg.norm(new_scores - scores, 1) < 1e-6:
                scores = new_scores
                break
            scores = new_scores

        # Pick top_k indices, then preserve chronological order
        top_indices = sorted(np.argsort(scores)[-top_k:].tolist())
        return [f"{valid[i][0]}: {valid[i][1]}" for i in top_indices]


class TopicExtractor:
    """
    Unsupervised topic modeling using Non-negative Matrix Factorization (NMF)
    over a TF-IDF document-term matrix.
    """

    def extract_topics(self, segments: List[dict], top_n: int = 5) -> List[str]:
        texts = [s.get("text", "").strip() for s in segments if s.get("text", "").strip()]
        if not texts:
            return ["General Discussion"]

        vectorizer = TfidfVectorizer(
            stop_words="english",
            max_features=200,
            token_pattern=r"(?u)\b[a-zA-Z]{3,}\b",
        )
        try:
            tfidf = vectorizer.fit_transform(texts)
        except ValueError:
            return ["General Discussion"]

        feature_names = vectorizer.get_feature_names_out()
        if len(feature_names) == 0:
            return ["General Discussion"]

        n_samples, n_features = tfidf.shape
        n_topics = min(3, n_samples, n_features)

        if n_topics >= 2 and n_samples >= 3:
            nmf = NMF(n_components=n_topics, random_state=42, max_iter=300)
            nmf.fit(tfidf)
            topics: List[str] = []
            seen = set()
            for comp in nmf.components_:
                top_word_indices = comp.argsort()[-2:][::-1]
                for idx in top_word_indices:
                    word = str(feature_names[idx]).capitalize()
                    if word not in seen:
                        seen.add(word)
                        topics.append(word)
                    if len(topics) >= top_n:
                        return topics
            if topics:
                return topics

        # Single/few-segment fallback using TF-IDF weights directly
        mean_weights = np.asarray(tfidf.mean(axis=0)).ravel()
        top_indices = mean_weights.argsort()[-top_n:][::-1]
        return [str(feature_names[i]).capitalize() for i in top_indices if mean_weights[i] > 0] or ["General Discussion"]


textrank_summarizer = TextRankSummarizer()
topic_extractor = TopicExtractor()
