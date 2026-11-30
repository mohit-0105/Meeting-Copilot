import logging
from pathlib import Path
from typing import Tuple

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from app.ml.datasets import ACTION_ITEM_DATASET

logger = logging.getLogger("meeting-copilot.ml.action")

ARTIFACT_PATH = Path(__file__).resolve().parent / "artifacts" / "action_classifier.joblib"


class ActionItemClassifier:
    """
    Supervised NLP classifier (TF-IDF bigrams + Logistic Regression) that
    predicts whether a transcript utterance represents an actionable task.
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
        texts = [t for t, _ in ACTION_ITEM_DATASET]
        labels = [y for _, y in ACTION_ITEM_DATASET]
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
                logger.warning(f"Could not load saved action classifier, retraining: {e}")
        self.train(save=True)

    def predict(self, text: str, threshold: float = 0.52) -> Tuple[bool, float]:
        """Returns (is_action_item, confidence_probability)."""
        if not text or not text.strip():
            return False, 0.0
        if self.pipeline is None:
            self._load_or_train()

        probs = self.pipeline.predict_proba([text])[0]
        action_prob = float(probs[1])
        return action_prob >= threshold, round(action_prob, 4)


action_classifier = ActionItemClassifier()
