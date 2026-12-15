"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Database, FileUp, Search } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { useAuth } from "../../context/AuthContext";
import { apiFetch } from "../../lib/api";

interface ParsedCandidate {
  id: number;
  candidate_code: string;
  name: string;
  email: string | null;
  phone: string | null;
  source_resume: string | null;
  skills: string[];
  programming_languages: string[];
  expertise_areas: string[];
  education: string[];
  projects: string[];
  experience: string[];
  certifications: string[];
  extraction_warnings: string[];
}

interface RagHit {
  score: number;
  source_type: string;
  candidate_name: string | null;
  source_section: string | null;
  domain: string | null;
  text: string;
}

export default function ResumeAnalysisPage() {
  const { user, refreshUser } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [parsed, setParsed] = useState<ParsedCandidate | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [ragQuery, setRagQuery] = useState("machine learning computer vision pytorch");
  const [ragHits, setRagHits] = useState<RagHit[]>([]);
  const [searchingRag, setSearchingRag] = useState(false);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiFetch<ParsedCandidate>("/api/candidates/upload-resume", {
        method: "POST",
        body: formData,
      });
      setParsed(res);
      await refreshUser();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Resume upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleRagSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ragQuery.trim()) return;
    setSearchingRag(true);
    try {
      const res = await apiFetch<{ results: RagHit[] }>("/api/rag/query", {
        method: "POST",
        body: JSON.stringify({
          query: ragQuery,
          candidate_id: parsed?.id ?? null,
          source_type: "all",
          top_k: 5,
        }),
      });
      setRagHits(res.results);
    } finally {
      setSearchingRag(false);
    }
  };

  return (
    <AppShell
      title="Resume Analysis & RAG Evidence"
      subtitle="PyMuPDF extraction, structured skill profiling, and MiniLM vector retrieval"
    >
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Upload Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <FileUp className="h-4 w-4 text-blue-500" /> Upload PDF Resume
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Runs the exact PyMuPDF + regex + skill vocabulary extraction pipeline and indexes chunks into the vector store.
            </p>

            <form onSubmit={handleUpload} className="mt-4 space-y-4">
              <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-6 text-center cursor-pointer hover:border-blue-500 transition-colors">
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
                <FileUp className="h-8 w-8 text-blue-500 mx-auto mb-2" />
                <p className="text-sm font-medium">
                  {file ? file.name : "Click to select a PDF resume (max 10 MB)"}
                </p>
                <p className="text-xs text-slate-500 mt-1">Supported format: .pdf</p>
              </label>

              {uploadError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
                  {uploadError}
                </div>
              )}

              <button
                type="submit"
                disabled={!file || uploading}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                {uploading ? "Extracting & Indexing..." : "Analyze & Index Resume"}
              </button>
            </form>
          </div>

          {parsed && (
            <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-sm font-semibold">
                  <CheckCircle2 className="h-4 w-4" /> Profile Created ({parsed.candidate_code})
                </div>
                <Link
                  href={`/candidates/${parsed.id}`}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Open Full Profile →
                </Link>
              </div>

              <div>
                <p className="text-lg font-bold">{parsed.name}</p>
                <p className="text-xs text-slate-500">
                  {parsed.email || "No email"} · {parsed.phone || "No phone"}
                </p>
              </div>

              {parsed.extraction_warnings?.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>{parsed.extraction_warnings.join(" ")}</div>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-slate-400 mb-2">
                  Extracted Skills ({parsed.skills.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {parsed.skills.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-full text-xs bg-blue-500/10 text-blue-600 dark:text-blue-300"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RAG Evidence Query Column */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-violet-500" />
            <h2 className="text-base font-semibold">RAG Semantic Evidence Retrieval</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {user?.role === "candidate"
              ? "Queries normalized 384-d embeddings (all-MiniLM-L6-v2) strictly across your own uploaded resume sections and technical knowledge chunks."
              : "Queries normalized 384-d embeddings (all-MiniLM-L6-v2) across indexed resume sections and technical knowledge chunks."}
          </p>

          <form onSubmit={handleRagSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={ragQuery}
                onChange={(e) => setRagQuery(e.target.value)}
                placeholder="Query candidate experience or technical topic..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-violet-500"
              />
            </div>
            <button
              type="submit"
              disabled={searchingRag}
              className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
            >
              {searchingRag ? "Searching..." : "Retrieve"}
            </button>
          </form>

          <div className="space-y-3 pt-2">
            {ragHits.length === 0 ? (
              <p className="text-xs text-slate-500">
                Run a query to inspect cosine-similarity evidence chunks from the RAG vector store.
              </p>
            ) : (
              ragHits.map((hit, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-violet-600 dark:text-violet-400">
                      [{hit.source_type}] {hit.candidate_name || hit.domain} · {hit.source_section}
                    </span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      sim: {hit.score.toFixed(4)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {hit.text}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
