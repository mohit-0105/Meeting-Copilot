"use client";

import React, { useState, useEffect, useCallback } from "react";

interface MLMetricsResponse {
  action_item_classifier: {
    model: string;
    dataset_size: number;
    cv_folds: number;
    accuracy: number;
    precision: number;
    recall: number;
    f1_score: number;
    confusion_matrix: number[][];
  };
  sentiment_classifier: {
    model: string;
    dataset_size: number;
    cv_folds: number;
    accuracy: number;
    macro_f1: number;
    classes: string[];
    confusion_matrix: number[][];
  };
  semantic_retriever: {
    model: string;
    eval_queries: number;
    mrr: number;
    recall_at_3: number;
  };
  unsupervised_summarization: {
    summarizer: string;
    topic_model: string;
  };
}

interface PredictResponse {
  text: string;
  action_item: {
    is_action: boolean;
    confidence: number;
  };
  sentiment: {
    label: string;
    probabilities: Record<string, number>;
  };
}

interface MLMetricsViewProps {
  apiBase: string;
}

const SAMPLE_SENTENCES = [
  "I will prepare the comparative vendor report before tomorrow noon.",
  "Production is down and customers are blocked, we need an emergency hotfix!",
  "Great job everyone, the live demo worked flawlessly!",
  "Let's align with the design team and review the architecture together.",
];

export function MLMetricsView({ apiBase }: MLMetricsViewProps) {
  const [metrics, setMetrics] = useState<MLMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inputText, setInputText] = useState(SAMPLE_SENTENCES[0]);
  const [predicting, setPredicting] = useState(false);
  const [prediction, setPrediction] = useState<PredictResponse | null>(null);

  const fetchMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/api/ml/metrics`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: MLMetricsResponse = await res.json();
      setMetrics(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load ML metrics");
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  const runInference = useCallback(
    async (textToTest: string) => {
      if (!textToTest.trim()) return;
      setPredicting(true);
      try {
        const res = await fetch(`${apiBase}/api/ml/predict`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: textToTest.trim() }),
        });
        if (res.ok) {
          const data: PredictResponse = await res.json();
          setPrediction(data);
        }
      } catch (err) {
        console.error("ML inference error:", err);
      } finally {
        setPredicting(false);
      }
    },
    [apiBase]
  );

  useEffect(() => {
    fetchMetrics();
    runInference(SAMPLE_SENTENCES[0]);
  }, [fetchMetrics, runInference]);

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">ML Models & Evaluation Dashboard</h2>
          <p className="text-sm text-slate-500 mt-1">
            Local Scikit-Learn NLP pipelines running alongside Deepgram & Gemini (5-Fold Stratified Cross-Validation)
          </p>
        </div>
        <button
          onClick={fetchMetrics}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition disabled:opacity-50"
        >
          {loading ? "Evaluating..." : "↻ Re-Run Evaluation"}
        </button>
      </div>

      {/* Live Inference Playground */}
      <section className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-800">⚡ Live Local ML Inference Playground</h3>
            <p className="text-xs text-slate-500">
              Test the trained TF-IDF + LogisticRegression classifiers in real time (zero external LLM API calls)
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runInference(inputText);
          }}
          className="flex gap-3"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Enter any meeting utterance to classify..."
            className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
          />
          <button
            type="submit"
            disabled={predicting || !inputText.trim()}
            className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
          >
            {predicting ? "Running..." : "Classify"}
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {SAMPLE_SENTENCES.map((sample, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setInputText(sample);
                runInference(sample);
              }}
              className="text-xs px-3 py-1.5 bg-white border border-slate-200 rounded-full text-slate-600 hover:border-blue-400 hover:text-blue-700 transition truncate max-w-xs"
            >
              {sample}
            </button>
          ))}
        </div>

        {prediction && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {/* Action Item Prediction */}
            <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Action-Item Classifier
              </span>
              <div className="flex items-center justify-between">
                <span
                  className={`text-sm font-bold px-2.5 py-1 rounded-md ${
                    prediction.action_item.is_action
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {prediction.action_item.is_action ? "✅ Action Item Detected" : "💬 Discussion / Non-Action"}
                </span>
                <span className="text-sm font-mono font-semibold text-slate-700">
                  {(prediction.action_item.confidence * 100).toFixed(1)}% prob
                </span>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    prediction.action_item.is_action ? "bg-emerald-500" : "bg-slate-400"
                  }`}
                  style={{ width: `${Math.round(prediction.action_item.confidence * 100)}%` }}
                />
              </div>
            </div>

            {/* Sentiment Prediction */}
            <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Sentiment Classifier
                </span>
                <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                  {prediction.sentiment.label}
                </span>
              </div>
              <div className="space-y-1.5">
                {Object.entries(prediction.sentiment.probabilities)
                  .sort((a, b) => b[1] - a[1])
                  .map(([cls, prob]) => (
                    <div key={cls} className="flex items-center gap-2 text-xs">
                      <span className="w-24 capitalize text-slate-600 font-medium">{cls}</span>
                      <div className="flex-1 bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all"
                          style={{ width: `${Math.round(prob * 100)}%` }}
                        />
                      </div>
                      <span className="w-12 text-right font-mono text-slate-500">
                        {(prob * 100).toFixed(1)}%
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>
      )}

      {/* Evaluation Metrics Grid */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Action Item Classifier */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
            <div>
              <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">Supervised Classification</span>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">Action-Item Detector</h3>
              <p className="text-xs text-slate-500 font-mono mt-0.5">{metrics.action_item_classifier.model}</p>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <MetricBox label="Accuracy" value={`${(metrics.action_item_classifier.accuracy * 100).toFixed(1)}%`} />
              <MetricBox label="Precision" value={`${(metrics.action_item_classifier.precision * 100).toFixed(1)}%`} />
              <MetricBox label="Recall" value={`${(metrics.action_item_classifier.recall * 100).toFixed(1)}%`} />
              <MetricBox label="F1-Score" value={`${(metrics.action_item_classifier.f1_score * 100).toFixed(1)}%`} highlight />
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">
                Confusion Matrix ({metrics.action_item_classifier.cv_folds}-Fold Stratified CV, N={metrics.action_item_classifier.dataset_size})
              </p>
              <div className="grid grid-cols-3 gap-1 text-xs text-center max-w-xs">
                <div />
                <div className="font-semibold text-slate-500 py-1">Pred 0</div>
                <div className="font-semibold text-slate-500 py-1">Pred 1</div>
                <div className="font-semibold text-slate-500 py-2 text-right pr-2">Actual 0</div>
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold py-2 rounded">
                  {metrics.action_item_classifier.confusion_matrix[0][0]}
                </div>
                <div className="bg-rose-50 border border-rose-200 text-rose-700 font-mono py-2 rounded">
                  {metrics.action_item_classifier.confusion_matrix[0][1]}
                </div>
                <div className="font-semibold text-slate-500 py-2 text-right pr-2">Actual 1</div>
                <div className="bg-rose-50 border border-rose-200 text-rose-700 font-mono py-2 rounded">
                  {metrics.action_item_classifier.confusion_matrix[1][0]}
                </div>
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold py-2 rounded">
                  {metrics.action_item_classifier.confusion_matrix[1][1]}
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Sentiment Classifier */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
            <div>
              <span className="text-xs font-bold text-purple-600 uppercase tracking-wider">Multi-Class Classification</span>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">Meeting Sentiment Classifier</h3>
              <p className="text-xs text-slate-500 font-mono mt-0.5">{metrics.sentiment_classifier.model}</p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <MetricBox label="Accuracy" value={`${(metrics.sentiment_classifier.accuracy * 100).toFixed(1)}%`} />
              <MetricBox label="Macro F1" value={`${(metrics.sentiment_classifier.macro_f1 * 100).toFixed(1)}%`} highlight />
              <MetricBox label="Dataset N" value={`${metrics.sentiment_classifier.dataset_size}`} />
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">
                4-Class Confusion Matrix ({metrics.sentiment_classifier.cv_folds}-Fold CV)
              </p>
              <div className="overflow-x-auto">
                <table className="text-xs text-center border-collapse">
                  <thead>
                    <tr>
                      <th className="p-1" />
                      {metrics.sentiment_classifier.classes.map((c) => (
                        <th key={c} className="px-2 py-1 font-semibold text-slate-500 capitalize">
                          {c.slice(0, 5)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.sentiment_classifier.confusion_matrix.map((row, rIdx) => (
                      <tr key={rIdx}>
                        <td className="pr-2 py-1 font-semibold text-slate-500 capitalize text-right">
                          {metrics.sentiment_classifier.classes[rIdx]}
                        </td>
                        {row.map((val, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-3 py-1.5 font-mono border border-slate-100 rounded ${
                              rIdx === cIdx
                                ? "bg-emerald-50 text-emerald-800 font-bold"
                                : val > 0
                                ? "bg-amber-50 text-amber-800"
                                : "bg-slate-50 text-slate-400"
                            }`}
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Card 3: Semantic Vector Retriever */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
            <div>
              <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Information Retrieval</span>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">LSA Semantic RAG Retriever</h3>
              <p className="text-xs text-slate-500 font-mono mt-0.5">{metrics.semantic_retriever.model}</p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <MetricBox label="MRR" value={metrics.semantic_retriever.mrr.toFixed(3)} highlight />
              <MetricBox label="Recall@3" value={`${(metrics.semantic_retriever.recall_at_3 * 100).toFixed(0)}%`} highlight />
              <MetricBox label="Eval Queries" value={`${metrics.semantic_retriever.eval_queries}`} />
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Projects transcript chunks into a dense Latent Semantic Analysis subspace via{" "}
              <code className="bg-slate-100 px-1 rounded">TruncatedSVD</code> + L2 normalization and ranks results by{" "}
              <code className="bg-slate-100 px-1 rounded">cosine_similarity</code>.
            </p>
          </div>

          {/* Card 4: Unsupervised NLP */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
            <div>
              <span className="text-xs font-bold text-amber-600 uppercase tracking-wider">Unsupervised Learning</span>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">TextRank & Topic Modeling</h3>
            </div>
            <div className="space-y-3 text-xs text-slate-700">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div className="font-bold text-slate-800">Extractive Summarizer</div>
                <div className="font-mono text-slate-600 mt-0.5">{metrics.unsupervised_summarization.summarizer}</div>
                <p className="text-slate-500 mt-1">
                  Constructs a sentence-similarity adjacency matrix and computes eigenvector centrality via Power Iteration.
                </p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div className="font-bold text-slate-800">Topic Modeling</div>
                <div className="font-mono text-slate-600 mt-0.5">{metrics.unsupervised_summarization.topic_model}</div>
                <p className="text-slate-500 mt-1">
                  Factorizes the document-term TF-IDF matrix (V ≈ WH) to extract latent meeting topics.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricBox({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div
      className={`p-2.5 rounded-lg border ${
        highlight ? "bg-blue-50 border-blue-200 text-blue-900" : "bg-slate-50 border-slate-200 text-slate-800"
      }`}
    >
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
      <div className="text-base font-bold font-mono mt-0.5">{value}</div>
    </div>
  );
}

export default MLMetricsView;
