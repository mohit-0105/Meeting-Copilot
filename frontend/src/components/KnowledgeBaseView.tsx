"use client";

import React, { useState } from "react";
import { RAGSource } from "../types/meeting";

interface SearchResultItem {
  id: string;
  meeting_id: string;
  meeting_title: string;
  speaker: string;
  text: string;
  timestamp: string;
  relevance_score?: number;
}

interface KnowledgeBaseViewProps {
  apiBase: string;
}

export function KnowledgeBaseView({ apiBase }: KnowledgeBaseViewProps) {
  const [activeTab, setActiveTab] = useState<"ask" | "search">("ask");

  // Global Copilot RAG State
  const [askQuery, setAskQuery] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [askAnswer, setAskAnswer] = useState<string | null>(null);
  const [askSources, setAskSources] = useState<RAGSource[]>([]);
  const [askError, setAskError] = useState<string | null>(null);

  // Keyword / Semantic Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  // Handle Global RAG Ask
  const handleAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askQuery.trim() || isAsking) return;

    setIsAsking(true);
    setAskError(null);
    try {
      const res = await fetch(`${apiBase}/api/copilot/global-query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: askQuery.trim() }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setAskAnswer(data.answer);
      setAskSources(data.sources || []);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to query Copilot";
      setAskError(message);
    } finally {
      setIsAsking(false);
    }
  };

  // Handle Search Submit
  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || isSearching) return;

    setIsSearching(true);
    setHasSearched(true);
    try {
      const res = await fetch(
        `${apiBase}/api/search?q=${encodeURIComponent(searchQuery.trim())}`
      );
      if (res.ok) {
        const data: SearchResultItem[] = await res.json();
        setSearchResults(data);
      }
    } catch (err) {
      console.error("Search failed:", err);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-white min-w-0 h-full overflow-hidden">
      {/* Header */}
      <header className="h-20 border-b border-slate-200 bg-white flex items-center justify-between px-8 shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Knowledge Base & RAG</h2>
          <p className="text-xs text-slate-500 mt-1">
            Search transcripts and query decisions across all stored meetings
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-semibold">
          <button
            onClick={() => setActiveTab("ask")}
            className={`px-3 py-1.5 rounded-md transition ${
              activeTab === "ask"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            ✨ Ask Cross-Meeting AI
          </button>
          <button
            onClick={() => setActiveTab("search")}
            className={`px-3 py-1.5 rounded-md transition ${
              activeTab === "search"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            🔍 Keyword & Segment Search
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-8 max-w-5xl w-full mx-auto space-y-6">
        {activeTab === "ask" ? (
          <div className="space-y-6">
            {/* Ask AI Card */}
            <div className="bg-gradient-to-br from-blue-50/60 to-indigo-50/40 border border-blue-100 rounded-2xl p-6 shadow-sm">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-2">
                <span>🤖</span> Ask Copilot Anything Across All Meetings
              </h3>
              <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                Gemini analyzes transcript segments across all your recorded meetings to synthesize an answer with exact citations and source timestamps.
              </p>

              <form onSubmit={handleAskSubmit} className="flex gap-3">
                <input
                  type="text"
                  value={askQuery}
                  onChange={(e) => setAskQuery(e.target.value)}
                  placeholder="e.g. What were the key conclusions about the budget or roadmap?"
                  disabled={isAsking}
                  className="flex-1 px-4 py-3 text-sm border border-slate-300 rounded-xl bg-white shadow-inner focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                />
                <button
                  type="submit"
                  disabled={isAsking || !askQuery.trim()}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm shadow transition disabled:opacity-50 flex items-center gap-2"
                >
                  {isAsking ? (
                    <>
                      <span className="animate-spin text-base">⏳</span>
                      <span>Thinking...</span>
                    </>
                  ) : (
                    <>
                      <span>Ask AI</span>
                      <span>→</span>
                    </>
                  )}
                </button>
              </form>

              {/* Quick Prompt Ideas */}
              <div className="flex flex-wrap items-center gap-2 mt-4 text-xs">
                <span className="text-slate-400 font-medium">Try asking:</span>
                {[
                  "What action items were assigned regarding roadmap?",
                  "What vendor concerns were raised?",
                  "Summarize key decisions across recent syncs",
                ].map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setAskQuery(prompt);
                    }}
                    className="bg-white/80 border border-slate-200 text-slate-700 px-2.5 py-1 rounded-lg hover:bg-white hover:text-blue-600 transition"
                  >
                    &ldquo;{prompt}&rdquo;
                  </button>
                ))}
              </div>
            </div>

            {/* Answer Display */}
            {askError && (
              <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
                <strong>Error:</strong> {askError}
              </div>
            )}

            {askAnswer && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5 animate-fade-in">
                <div>
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                    Synthesized Answer
                  </h4>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-slate-800 text-[15px] leading-relaxed">
                    {askAnswer}
                  </div>
                </div>

                {/* Cited Sources */}
                {askSources.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Cited Transcript Sources ({askSources.length})
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {askSources.map((src, i) => (
                        <div
                          key={i}
                          className="bg-white border border-slate-200 rounded-lg p-3 text-xs space-y-1.5 shadow-sm"
                        >
                          <div className="flex items-center justify-between text-slate-400">
                            <span className="font-semibold text-blue-600 line-clamp-1">
                              📂 {src.meeting_title}
                            </span>
                            <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">
                              ⏱️ {src.timestamp}
                            </span>
                          </div>
                          <p className="text-slate-700">
                            <strong className="text-slate-900">{src.speaker}: </strong>
                            &ldquo;{src.text}&rdquo;
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Search Input */}
            <form onSubmit={handleSearchSubmit} className="flex gap-3">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search across all transcripts (e.g. 'roadmap', 'budget', 'vendor')..."
                  className="w-full pl-10 pr-4 py-3 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                />
                <span className="absolute left-3.5 top-3.5 text-slate-400 text-sm">🔍</span>
              </div>
              <button
                type="submit"
                disabled={isSearching || !searchQuery.trim()}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm shadow transition disabled:opacity-50"
              >
                {isSearching ? "Searching..." : "Search"}
              </button>
            </form>

            {/* Results Feed */}
            {hasSearched && (
              <div className="space-y-3">
                <div className="text-xs text-slate-500">
                  Found {searchResults.length} matching segment(s)
                </div>

                {searchResults.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 border border-dashed rounded-xl">
                    No transcript segments matched your search query.
                  </div>
                ) : (
                  searchResults.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow transition space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-blue-600">
                          {item.meeting_title}
                        </span>
                        <div className="flex items-center gap-2 text-slate-400 font-mono text-[11px]">
                          <span>ID: {item.meeting_id}</span>
                          <span>•</span>
                          <span>⏱️ {item.timestamp}</span>
                        </div>
                      </div>
                      <p className="text-sm text-slate-800">
                        <strong className="text-slate-900">{item.speaker}: </strong>
                        {item.text}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default KnowledgeBaseView;

