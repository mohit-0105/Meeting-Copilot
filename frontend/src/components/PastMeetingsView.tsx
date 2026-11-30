"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Meeting, ActionItem, MeetingSummary } from "../types/meeting";

interface PastMeetingsViewProps {
  apiBase: string;
  onSelectMeetingForLive?: (meetingId: string, title: string) => void;
}

export function PastMeetingsView({
  apiBase,
  onSelectMeetingForLive,
}: PastMeetingsViewProps) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected meeting for detailed view modal
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [meetingDetailsLoading, setMeetingDetailsLoading] = useState(false);

  // New Meeting Form state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newAgenda, setNewAgenda] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Filter state
  const [filterQuery, setFilterQuery] = useState("");

  const fetchMeetings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/api/meetings`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: Meeting[] = await res.json();
      setMeetings(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load meetings";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  // Open detail modal for a specific meeting
  const handleOpenDetails = async (meetingId: string) => {
    setMeetingDetailsLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/meetings/${meetingId}`);
      if (res.ok) {
        const fullMeeting: Meeting = await res.json();
        setSelectedMeeting(fullMeeting);
      }
    } catch (err) {
      console.error("Failed to load meeting details:", err);
    } finally {
      setMeetingDetailsLoading(false);
    }
  };

  // Toggle Action Item status in detail modal
  const handleToggleAction = async (item: ActionItem) => {
    if (!selectedMeeting) return;
    const newStatus = item.status === "completed" ? "pending" : "completed";

    setSelectedMeeting((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        action_items: prev.action_items.map((a) =>
          a.id === item.id ? { ...a, status: newStatus } : a
        ),
      };
    });

    try {
      await fetch(
        `${apiBase}/api/meetings/${selectedMeeting.id}/action-items/${item.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        }
      );
    } catch (err) {
      console.error("Failed to update action item:", err);
    }
  };

  // Delete Meeting
  const handleDeleteMeeting = async (meetingId: string) => {
    if (!window.confirm("Are you sure you want to delete this meeting?")) return;
    try {
      const res = await fetch(`${apiBase}/api/meetings/${meetingId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setMeetings((prev) => prev.filter((m) => m.id !== meetingId));
        if (selectedMeeting?.id === meetingId) {
          setSelectedMeeting(null);
        }
      }
    } catch (err) {
      console.error("Failed to delete meeting:", err);
    }
  };

  // Create New Meeting
  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setIsCreating(true);
    try {
      const agendaList = newAgenda
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch(`${apiBase}/api/meetings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim(), agenda: agendaList }),
      });

      if (res.ok) {
        const created: Meeting = await res.json();
        setMeetings((prev) => [created, ...prev]);
        setShowCreateModal(false);
        setNewTitle("");
        setNewAgenda("");
        if (onSelectMeetingForLive) {
          onSelectMeetingForLive(created.id, created.title);
        }
      }
    } catch (err) {
      console.error("Failed to create meeting:", err);
    } finally {
      setIsCreating(false);
    }
  };

  const filteredMeetings = meetings.filter((m) =>
    m.title.toLowerCase().includes(filterQuery.toLowerCase()) ||
    m.id.toLowerCase().includes(filterQuery.toLowerCase())
  );

  return (
    <div className="flex-1 flex flex-col bg-white min-w-0 h-full overflow-hidden">
      {/* Header */}
      <header className="h-20 border-b border-slate-200 bg-white flex items-center justify-between px-8 shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Past & Saved Meetings</h2>
          <p className="text-xs text-slate-500 mt-1">
            Browse stored meeting transcripts, action items, and summaries
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg shadow-sm hover:bg-blue-700 transition flex items-center gap-2"
          >
            <span>➕</span>
            <span>New Meeting</span>
          </button>
          <button
            onClick={fetchMeetings}
            disabled={isLoading}
            className="px-3 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition"
            title="Refresh list"
          >
            🔄
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="px-8 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
        <div className="relative w-80">
          <input
            type="text"
            placeholder="Filter meetings by title or ID..."
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-600"
          />
          <span className="absolute left-3 top-2.5 text-slate-400 text-sm">🔍</span>
        </div>
        <span className="text-xs text-slate-500">
          Showing {filteredMeetings.length} of {meetings.length} meetings
        </span>
      </div>

      {/* Meetings Grid / List */}
      <div className="flex-1 overflow-y-auto p-8">
        {isLoading ? (
          <div className="h-64 flex flex-col items-center justify-center text-slate-400 gap-3">
            <span className="animate-spin text-3xl">⏳</span>
            <p className="text-sm">Loading stored meetings...</p>
          </div>
        ) : error ? (
          <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
            <p className="font-semibold">Error loading meetings:</p>
            <p className="mt-1">{error}</p>
            <button
              onClick={fetchMeetings}
              className="mt-3 px-3 py-1 bg-red-600 text-white rounded text-xs font-semibold hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        ) : filteredMeetings.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-slate-400 gap-3">
            <span className="text-4xl">📭</span>
            <p className="text-sm">No meetings found. Create a new meeting to get started!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMeetings.map((m) => (
              <div
                key={m.id}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-bold text-slate-900 group-hover:text-blue-600 transition line-clamp-1">
                      {m.title}
                    </h3>
                    <span
                      className={`text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                        m.status === "completed"
                          ? "bg-slate-100 text-slate-600"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 font-mono mb-3">
                    ID: {m.id} • {new Date(m.created_at).toLocaleDateString()}
                  </p>

                  {m.summary ? (
                    <p className="text-xs text-slate-600 line-clamp-2 mb-4 leading-relaxed bg-slate-50 p-2.5 rounded border border-slate-100">
                      {m.summary}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-400 italic mb-4">
                      No summary generated yet.
                    </p>
                  )}

                  <div className="flex items-center gap-3 text-xs text-slate-500 mb-4">
                    <span>💬 {m.segments?.length || m.segment_count || 0} segments</span>
                    <span>•</span>
                    <span>✅ {m.action_items?.length || m.action_item_count || 0} action items</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenDetails(m.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition"
                    >
                      View Details
                    </button>
                    {onSelectMeetingForLive && (
                      <button
                        onClick={() => onSelectMeetingForLive(m.id, m.title)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                        title="Set as active meeting"
                      >
                        🎙️ Join
                      </button>
                    )}
                  </div>

                  <button
                    onClick={() => handleDeleteMeeting(m.id)}
                    className="text-slate-400 hover:text-red-600 p-1.5 rounded transition text-xs"
                    title="Delete meeting"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Meeting Detail Modal */}
      {selectedMeeting && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white max-w-3xl w-full rounded-2xl shadow-2xl p-8 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b pb-4">
              <div>
                <div className="flex items-center gap-3">
                  <h3 className="text-2xl font-bold text-slate-900">
                    {selectedMeeting.title}
                  </h3>
                  <span
                    className={`text-xs font-semibold uppercase px-2 py-0.5 rounded-full ${
                      selectedMeeting.status === "completed"
                        ? "bg-slate-100 text-slate-700"
                        : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    }`}
                  >
                    {selectedMeeting.status}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono mt-1">
                  ID: {selectedMeeting.id} • Created:{" "}
                  {new Date(selectedMeeting.created_at).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => setSelectedMeeting(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-xl"
              >
                ✕
              </button>
            </div>

            {/* Summary */}
            {selectedMeeting.summary && (
              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Executive Summary
                </h4>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-sm text-slate-700 leading-relaxed">
                  {selectedMeeting.summary}
                </div>
              </div>
            )}

            {/* Agenda */}
            {selectedMeeting.agenda && selectedMeeting.agenda.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Agenda Topics
                </h4>
                <div className="flex flex-wrap gap-2">
                  {selectedMeeting.agenda.map((ag, i) => (
                    <span
                      key={i}
                      className="text-xs bg-slate-100 text-slate-700 px-3 py-1 rounded-full border border-slate-200"
                    >
                      🎯 {ag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Action Items */}
            <div>
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Action Items ({selectedMeeting.action_items?.length || 0})
              </h4>
              {!selectedMeeting.action_items || selectedMeeting.action_items.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No action items recorded.</p>
              ) : (
                <div className="space-y-2">
                  {selectedMeeting.action_items.map((item) => (
                    <div
                      key={item.id}
                      className="flex gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200 items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={item.status === "completed"}
                          onChange={() => handleToggleAction(item)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <span
                          className={`text-sm ${
                            item.status === "completed"
                              ? "line-through text-slate-400"
                              : "text-slate-800 font-medium"
                          }`}
                        >
                          {item.title}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 flex gap-2">
                        {item.assignee && <span>👤 {item.assignee}</span>}
                        {item.due_date && <span>📅 {item.due_date}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Transcript Preview */}
            <div>
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Transcript Segments ({selectedMeeting.segments?.length || 0})
              </h4>
              {!selectedMeeting.segments || selectedMeeting.segments.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No transcript segments recorded.</p>
              ) : (
                <div className="max-h-60 overflow-y-auto space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  {selectedMeeting.segments.map((seg) => (
                    <div key={seg.id} className="flex gap-3 text-xs">
                      <span className="font-mono text-slate-400 shrink-0">{seg.timestamp}</span>
                      <span className="font-bold text-slate-700 shrink-0">{seg.speaker}:</span>
                      <span className="text-slate-800">{seg.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <div className="flex gap-3">
                <button
                  onClick={() =>
                    window.open(
                      `${apiBase}/api/meetings/${selectedMeeting.id}/export?format=html`,
                      "_blank"
                    )
                  }
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                >
                  Download HTML Dashboard
                </button>
                <button
                  onClick={() =>
                    window.open(
                      `${apiBase}/api/meetings/${selectedMeeting.id}/export?format=markdown`,
                      "_blank"
                    )
                  }
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                >
                  Download Markdown
                </button>
              </div>

              <button
                onClick={() => setSelectedMeeting(null)}
                className="px-4 py-2 bg-slate-800 text-white rounded-lg text-xs font-semibold hover:bg-slate-900 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create New Meeting Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl p-6 space-y-5">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900">Create New Meeting</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateMeeting} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Meeting Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Q4 Executive Sync"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Agenda Items (comma separated)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Budget review, Marketing KPI, Hiring"
                  value={newAgenda}
                  onChange={(e) => setNewAgenda(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating || !newTitle.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition disabled:opacity-50"
                >
                  {isCreating ? "Creating..." : "Create Meeting"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default PastMeetingsView;

