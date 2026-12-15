"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { useAuth } from "../../context/AuthContext";
import { API_BASE, apiFetch, getToken } from "../../lib/api";

interface CandidateLite {
  id: number;
  candidate_code: string;
  name: string;
}

interface ReportPayload {
  candidate: {
    id: number;
    candidate_code: string;
    name: string;
    email: string | null;
    source_resume: string | null;
    skills: string[];
  };
  overall_score_5: number | null;
  overall_percentage: number | null;
  total_evaluated_responses: number;
  assessments_count: number;
  interviews_count: number;
  interview_average_5: number | null;
  skill_breakdown: Array<{ skill: string; average_score_5: number; percentage: number; questions_evaluated: number }>;
  strengths: string[];
  weaknesses: string[];
  job_skill_gaps: string[];
  concept_gaps: string[];
  evaluation_history: Array<{
    source: string;
    question_id: string;
    question_text: string;
    domain: string;
    difficulty: string;
    predicted_score: number;
    feedback: string | null;
  }>;
  summary: string;
}

export default function ReportsPage() {
  const { user } = useAuth();
  const [candidates, setCandidates] = useState<CandidateLite[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramId = params.get("candidateId");
    apiFetch<CandidateLite[]>("/api/candidates")
      .then((list) => {
        setCandidates(list);
        const target = paramId ? Number(paramId) : user?.candidate_id || list[0]?.id || null;
        if (target) loadReport(target);
      })
      .catch(() => {});
  }, [user?.candidate_id]);

  const loadReport = async (id: number) => {
    setSelectedId(id);
    const res = await apiFetch<ReportPayload>(`/api/reports/candidate/${id}`);
    setReport(res);
  };

  const handleDownloadPdf = async () => {
    if (!selectedId) return;
    setDownloading(true);
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/api/reports/candidate/${selectedId}/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("PDF generation failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `AURA_Report_${report?.candidate.candidate_code || selectedId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AppShell
      title="Candidate Assessment Reports"
      subtitle="Structured evaluation summary, skill gaps, and downloadable PDF export"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {user?.role !== "candidate" ? (
            <select
              value={selectedId ?? ""}
              onChange={(e) => loadReport(Number(e.target.value))}
              className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 text-sm"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.candidate_code})
                </option>
              ))}
            </select>
          ) : (
            <div className="px-4 py-2 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 text-sm font-semibold">
              {report ? `${report.candidate.name} (${report.candidate.candidate_code})` : "Your Assessment Report"}
            </div>
          )}

          <button
            onClick={handleDownloadPdf}
            disabled={!report || downloading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {downloading ? "Generating PDF..." : "Download PDF Report"}
          </button>
        </div>

        {report && (
          <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-7 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
              <div>
                <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 text-xs font-semibold">
                  <FileText className="h-4 w-4" /> AURA Official Candidate Report
                </div>
                <h2 className="text-2xl font-bold mt-1">{report.candidate.name}</h2>
                <p className="text-xs text-slate-500">
                  {report.candidate.candidate_code} · {report.candidate.email || "No email"} · Resume:{" "}
                  {report.candidate.source_resume || "N/A"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400">Overall Score</p>
                <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">
                  {report.overall_score_5 !== null ? `${report.overall_score_5}/5.0` : "Pending"}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold mb-1.5">Executive Summary</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{report.summary}</p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900">
                <p className="text-slate-400">Strengths</p>
                <p className="font-semibold mt-1 text-emerald-600 dark:text-emerald-400">
                  {report.strengths.join(", ") || "Pending evaluations"}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900">
                <p className="text-slate-400">Weaknesses</p>
                <p className="font-semibold mt-1 text-rose-500">
                  {report.weaknesses.join(", ") || "None observed"}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900">
                <p className="text-slate-400">Job Skill Gaps</p>
                <p className="font-semibold mt-1 text-amber-500">
                  {report.job_skill_gaps.join(", ") || "None"}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900">
                <p className="text-slate-400">Missing Concepts</p>
                <p className="font-semibold mt-1">
                  {report.concept_gaps.join(", ") || "None"}
                </p>
              </div>
            </div>

            {report.evaluation_history.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold mb-3">Answer Evaluation History</h3>
                <div className="space-y-2.5">
                  {report.evaluation_history.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                    >
                      <div className="flex justify-between font-semibold">
                        <span>
                          [{item.source}] {item.question_id} · {item.domain} ({item.difficulty})
                        </span>
                        <span className="font-mono text-blue-600 dark:text-blue-400">
                          {item.predicted_score.toFixed(2)} / 5.0
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">{item.question_text}</p>
                      {item.feedback && <p className="text-slate-500">{item.feedback}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
