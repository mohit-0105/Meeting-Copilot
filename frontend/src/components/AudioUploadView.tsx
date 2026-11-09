"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Meeting, AudioUploadResponse } from "../types/meeting";

interface AudioUploadViewProps {
  apiBase: string;
  onNavigateToMeeting?: (meetingId: string) => void;
}

export function AudioUploadView({
  apiBase,
  onNavigateToMeeting,
}: AudioUploadViewProps) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [selectedMeetingId, setSelectedMeetingId] = useState<string>("new");
  const [newMeetingTitle, setNewMeetingTitle] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<AudioUploadResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchMeetings = useCallback(async () => {
    try {
      const res = await fetch(`${apiBase}/api/meetings`);
      if (res.ok) {
        const data: Meeting[] = await res.json();
        setMeetings(data);
      }
    } catch (err) {
      console.error("Failed to load meetings for upload:", err);
    }
  }, [apiBase]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      if (!newMeetingTitle) {
        setNewMeetingTitle(file.name.replace(/\.[^/.]+$/, ""));
      }
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setIsUploading(true);
    setErrorMessage(null);
    setUploadResult(null);

    try {
      let targetMeetingId = selectedMeetingId;

      // 1. If user chose to create a new meeting for this audio
      if (selectedMeetingId === "new") {
        const titleToUse = newMeetingTitle.trim() || selectedFile.name;
        const createRes = await fetch(`${apiBase}/api/meetings`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: titleToUse }),
        });
        if (!createRes.ok) throw new Error("Failed to initialize new meeting record");
        const newMeeting: Meeting = await createRes.json();
        targetMeetingId = newMeeting.id;
      }

      // 2. Upload file via multipart/form-data
      const formData = new FormData();
      formData.append("file", selectedFile);

      const uploadRes = await fetch(
        `${apiBase}/api/meetings/${targetMeetingId}/upload-audio`,
        {
          method: "POST",
          body: formData,
        }
      );

      if (!uploadRes.ok) {
        const errData = await uploadRes.json().catch(() => ({}));
        throw new Error(errData.detail || `Upload failed with HTTP ${uploadRes.status}`);
      }

      const resultData: AudioUploadResponse = await uploadRes.json();
      setUploadResult(resultData);
      setSelectedFile(null);
      fetchMeetings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error uploading audio";
      setErrorMessage(msg);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-white min-w-0 h-full overflow-hidden">
      {/* Header */}
      <header className="h-20 border-b border-slate-200 bg-white flex items-center justify-between px-8 shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Audio Ingestion & Recordings</h2>
          <p className="text-xs text-slate-500 mt-1">
            Upload pre-recorded meeting audio files (.wav, .mp3, .webm, .m4a) for Deepgram transcription and indexing
          </p>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-8 max-w-3xl w-full mx-auto space-y-6">
        <form onSubmit={handleUpload} className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-6">
          {/* Target Meeting Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
              Destination Meeting
            </label>
            <select
              value={selectedMeetingId}
              onChange={(e) => setSelectedMeetingId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-600"
            >
              <option value="new">➕ Create a New Meeting from Recording</option>
              {meetings.map((m) => (
                <option key={m.id} value={m.id}>
                  Append to: {m.title} ({m.id})
                </option>
              ))}
            </select>
          </div>

          {selectedMeetingId === "new" && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
                New Meeting Title
              </label>
              <input
                type="text"
                value={newMeetingTitle}
                onChange={(e) => setNewMeetingTitle(e.target.value)}
                placeholder="e.g. Client Design Review Recording"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-600"
              />
            </div>
          )}

          {/* Drag & Drop File Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
              Select Audio File (.wav, .mp3, .m4a, .webm)
            </label>
            <div className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-8 flex flex-col items-center justify-center bg-white transition cursor-pointer text-center relative">
              <input
                type="file"
                accept="audio/*,.wav,.mp3,.m4a,.webm,.ogg"
                onChange={handleFileChange}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
              <span className="text-4xl mb-3">📼</span>
              {selectedFile ? (
                <div>
                  <p className="font-semibold text-sm text-slate-800">{selectedFile.name}</p>
                  <p className="text-xs text-slate-400 mt-1">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    Click to browse or drag and drop an audio recording
                  </p>
                  <p className="text-xs text-slate-400 mt-1">Supports high-res WAV, MP3, WebM, and M4A</p>
                </div>
              )}
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
              <strong>Error:</strong> {errorMessage}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={!selectedFile || isUploading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm shadow transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isUploading ? (
              <>
                <span className="animate-spin text-base">⏳</span>
                <span>Transcribing & Indexing Audio via Deepgram...</span>
              </>
            ) : (
              <span>Start Audio Transcription</span>
            )}
          </button>
        </form>

        {/* Upload Success Result Card */}
        {uploadResult && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">✅</span>
                <h3 className="font-bold text-slate-900">Audio Ingestion Successful!</h3>
              </div>
              <span className="text-xs font-mono text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                Meeting: {uploadResult.meeting_id}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs text-slate-600">
              <div className="bg-white p-3 rounded-lg border border-emerald-100">
                <span className="text-slate-400 block mb-0.5">Segments Transcribed</span>
                <span className="text-lg font-bold text-emerald-700">
                  {uploadResult.segments_added}
                </span>
              </div>
              <div className="bg-white p-3 rounded-lg border border-emerald-100">
                <span className="text-slate-400 block mb-0.5">Action Items Extracted</span>
                <span className="text-lg font-bold text-emerald-700">
                  {uploadResult.action_items_detected}
                </span>
              </div>
            </div>

            {/* Transcript Preview */}
            {uploadResult.transcript && uploadResult.transcript.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Generated Transcript
                </h4>
                <div className="space-y-2 max-h-48 overflow-y-auto bg-white p-3 rounded-lg border border-emerald-100">
                  {uploadResult.transcript.map((seg) => (
                    <div key={seg.id} className="text-xs flex gap-2">
                      <span className="font-mono text-slate-400">{seg.timestamp}</span>
                      <strong className="text-slate-800">{seg.speaker}:</strong>
                      <span className="text-slate-700">{seg.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {onNavigateToMeeting && (
              <button
                onClick={() => onNavigateToMeeting(uploadResult.meeting_id)}
                className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold transition"
              >
                Inspect Meeting Transcripts & Summary →
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default AudioUploadView;

