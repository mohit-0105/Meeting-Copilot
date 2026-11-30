"""
Training & Evaluation Suite for Meeting Copilot Local ML Models.
Run via:
    cd backend && PYTHONPATH=. ../.venv/bin/python -m app.ml.train_and_eval
"""
import json
from typing import Dict

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_predict

from app.ml.action_classifier import ActionItemClassifier
from app.ml.datasets import ACTION_ITEM_DATASET, SENTIMENT_DATASET
from app.ml.semantic_retriever import SemanticRetriever
from app.ml.sentiment_classifier import SentimentClassifier


def evaluate_models() -> Dict:
    # 1. Action-Item Classifier (5-fold Stratified Cross-Validation)
    act_clf = ActionItemClassifier()
    act_texts = [t for t, _ in ACTION_ITEM_DATASET]
    act_labels = [y for _, y in ACTION_ITEM_DATASET]

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    act_preds = cross_val_predict(act_clf._build_pipeline(), act_texts, act_labels, cv=skf)
    act_clf.train(save=True)

    act_metrics = {
        "model": "TF-IDF (1,2-gram) + LogisticRegression",
        "dataset_size": len(act_texts),
        "cv_folds": 5,
        "accuracy": round(float(accuracy_score(act_labels, act_preds)), 4),
        "precision": round(float(precision_score(act_labels, act_preds)), 4),
        "recall": round(float(recall_score(act_labels, act_preds)), 4),
        "f1_score": round(float(f1_score(act_labels, act_preds)), 4),
        "confusion_matrix": confusion_matrix(act_labels, act_preds).tolist(),
    }

    # 2. Sentiment Classifier (5-fold Stratified Cross-Validation)
    sent_clf = SentimentClassifier()
    sent_texts = [t for t, _ in SENTIMENT_DATASET]
    sent_labels = [y for _, y in SENTIMENT_DATASET]

    sent_preds = cross_val_predict(sent_clf._build_pipeline(), sent_texts, sent_labels, cv=skf)
    sent_clf.train(save=True)

    sent_metrics = {
        "model": "TF-IDF (1,2-gram) + LogisticRegression (4-class)",
        "dataset_size": len(sent_texts),
        "cv_folds": 5,
        "accuracy": round(float(accuracy_score(sent_labels, sent_preds)), 4),
        "macro_f1": round(float(f1_score(sent_labels, sent_preds, average="macro")), 4),
        "classes": sorted(list(set(sent_labels))),
        "confusion_matrix": confusion_matrix(sent_labels, sent_preds, labels=sorted(list(set(sent_labels)))).tolist(),
    }

    # 3. Semantic Retriever Evaluation (MRR & Recall@3)
    corpus = [
        {"id": "s1", "text": "We need to address international shipping bottlenecks and vendor delays."},
        {"id": "s2", "text": "The FastAPI WebSocket endpoint streams audio chunks to Deepgram."},
        {"id": "s3", "text": "Let's review the Q4 product roadmap and engineering milestones."},
        {"id": "s4", "text": "Database migration to PostgreSQL finished with zero downtime."},
        {"id": "s5", "text": "Action item: prepare the comparative pricing quote for next week."},
        {"id": "s6", "text": "Security audit requires updating IAM roles before deployment."},
    ]
    eval_queries = [
        ("logistics supply chain delay", "s1"),
        ("real-time speech transcription socket", "s2"),
        ("quarterly timeline and roadmap", "s3"),
        ("SQL database upgrade", "s4"),
        ("vendor pricing quote", "s5"),
        ("cloud permissions security review", "s6"),
    ]
    retriever = SemanticRetriever(n_components=4)
    reciprocal_ranks = []
    hits_at_3 = 0
    for q, expected_id in eval_queries:
        res = retriever.search(q, corpus, top_k=3)
        ids = [r["id"] for r in res]
        if expected_id in ids:
            rank = ids.index(expected_id) + 1
            reciprocal_ranks.append(1.0 / rank)
            hits_at_3 += 1
        else:
            reciprocal_ranks.append(0.0)

    ret_metrics = {
        "model": "TF-IDF + TruncatedSVD (LSA) + Cosine Similarity",
        "eval_queries": len(eval_queries),
        "mrr": round(float(np.mean(reciprocal_ranks)), 4),
        "recall_at_3": round(hits_at_3 / len(eval_queries), 4),
    }

    return {
        "action_item_classifier": act_metrics,
        "sentiment_classifier": sent_metrics,
        "semantic_retriever": ret_metrics,
        "unsupervised_summarization": {
            "summarizer": "TextRank (Cosine Similarity Graph + Power Iteration)",
            "topic_model": "Non-negative Matrix Factorization (NMF)",
        },
    }


if __name__ == "__main__":
    summary = evaluate_models()
    print("=== Meeting Copilot ML Evaluation Report ===")
    print(json.dumps(summary, indent=2))
