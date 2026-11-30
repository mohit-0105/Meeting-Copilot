import logging
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from app.ml.datasets import SENTIMENT_DATASET

logger = logging.getLogger("meeting-copilot.ml.sentiment")

ARTIFACT_PATH = Path(__file__).resolve().parent / "artifacts" / "sentiment_classifier.joblib"


class SentimentClassifier:
    """
    Multi-class supervised sentiment classifier (TF-IDF + Logistic Regression)
    trained on meeting discourse across {positive, collaborative, urgent, neutral}.
    """

    def __init__(self):
        self.pipeline: Pipeline | None = None
        self._load_or_train()

    def _build_pipeline(self) -> Pipeline:
        return Pipeline([
            (
                "tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    max_features=3000,
                    sublinear_tf=True,
                    lowercase=True,
                ),
            ),
            (
                "clf",
                LogisticRegression(
                    C=2.0,
                    class_weight="balanced",
                    max_iter=1000,
                    random_state=42,
                ),
            ),
        ])

    def train(self, save: bool = True) -> Pipeline:
        texts = [t for t, _ in SENTIMENT_DATASET]
        labels = [y for _, y in SENTIMENT_DATASET]
        pipeline = self._build_pipeline()
        pipeline.fit(texts, labels)
        self.pipeline = pipeline
        if save:
            ARTIFACT_PATH.parent.mkdir(parents=True, exist_ok=True)
            joblib.dump(pipeline, ARTIFACT_PATH)
        return pipeline

    def _load_or_train(self):
        if ARTIFACT_PATH.exists():
            try:
                self.pipeline = joblib.load(ARTIFACT_PATH)
                return
            except Exception as e:
                logger.warning(f"Could not load saved sentiment classifier, retraining: {e}")
        self.train(save=True)

    def predict_segment(self, text: str) -> Tuple[str, Dict[str, float]]:
        if not text or not text.strip():
            return "neutral", {"neutral": 1.0}
        if self.pipeline is None:
            self._load_or_train()

        probs = self.pipeline.predict_proba([text])[0]
        classes = list(self.pipeline.classes_)
        prob_map = {cls: float(p) for cls, p in zip(classes, probs)}
        best_cls = classes[int(np.argmax(probs))]
        return best_cls, prob_map

    def predict_meeting(self, segments: List[dict]) -> Tuple[str, float]:
        """Aggregates class probability distributions across all transcript segments."""
        texts = [s.get("text", "").strip() for s in segments if s.get("text", "").strip()]
        if not texts:
            return "neutral", 1.0
        if self.pipeline is None:
            self._load_or_train()

        probs_matrix = self.pipeline.predict_proba(texts)
        avg_probs = np.mean(probs_matrix, axis=0)
        classes = list(self.pipeline.classes_)
        best_idx = int(np.argmax(avg_probs))
        return classes[best_idx], round(float(avg_probs[best_idx]), 4)


sentiment_classifier = SentimentClassifier()
