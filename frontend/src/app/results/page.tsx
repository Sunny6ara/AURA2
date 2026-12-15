"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, BarChart3, FlaskConical } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "../../components/AppShell";
import { useAuth } from "../../context/AuthContext";
import { apiFetch } from "../../lib/api";

interface BenchmarksData {
  disclaimer: string;
  dataset_split: {
    total_questions: number;
    train_questions: number;
    test_questions: number;
    train_answers: number;
    test_answers: number;
  };
  reported_comparison: Array<{
    model: string;
    mae: number;
    pearson: number;
    spearman: number;
    note: string;
  }>;
  hybrid_feature_importance: Array<{ feature: string; importance: string }>;
  qwen_rubric_comparison: Array<{ rubric: string; MAE: string; Pearson: string; Spearman: string }>;
  resume_method_summary: Array<{ method: string; top_candidates: string; mean_score: string }>;
}

interface CandidateLite {
  id: number;
  candidate_code: string;
  name: string;
}

interface CandidateReport {
  overall_score_5: number | null;
  overall_percentage: number | null;
  total_evaluated_responses: number;
  skill_breakdown: Array<{ skill: string; average_score_5: number; percentage: number; questions_evaluated: number }>;
  strengths: string[];
  weaknesses: string[];
  job_skill_gaps: string[];
  concept_gaps: string[];
  evaluation_history: Array<{
    source: string;
    question_id: string;
    domain: string;
    predicted_score: number;
    concept_coverage: number;
    evaluator_model: string;
  }>;
}

export default function ResultsAndResearchPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"analytics" | "research">("analytics");
  const [candidates, setCandidates] = useState<CandidateLite[]>([]);
  const [selectedCandId, setSelectedCandId] = useState<number | null>(null);
  const [report, setReport] = useState<CandidateReport | null>(null);
  const [benchmarks, setBenchmarks] = useState<BenchmarksData | null>(null);

  useEffect(() => {
    apiFetch<BenchmarksData>("/api/research/benchmarks").then(setBenchmarks).catch(() => {});
    apiFetch<CandidateLite[]>("/api/candidates")
      .then((list) => {
        setCandidates(list);
        const initialId = user?.candidate_id || list[0]?.id || null;
        if (initialId) {
          setSelectedCandId(initialId);
          apiFetch<CandidateReport>(`/api/reports/candidate/${initialId}`).then(setReport);
        }
      })
      .catch(() => {});
  }, [user?.candidate_id]);

  const handleCandidateChange = async (id: number) => {
    setSelectedCandId(id);
    const r = await apiFetch<CandidateReport>(`/api/reports/candidate/${id}`);
    setReport(r);
  };

  return (
    <AppShell
      title="Assessment Results & Research Benchmarks"
      subtitle="Live candidate evaluation analytics separated transparently from offline research metrics"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 text-xs font-semibold">
            <button
              onClick={() => setTab("analytics")}
              className={`px-4 py-2 rounded-lg flex items-center gap-2 cursor-pointer ${
                tab === "analytics" ? "bg-blue-600 text-white" : "text-slate-500"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" /> Live Candidate Analytics
            </button>
            <button
              onClick={() => setTab("research")}
              className={`px-4 py-2 rounded-lg flex items-center gap-2 cursor-pointer ${
                tab === "research" ? "bg-violet-600 text-white" : "text-slate-500"
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" /> Research Benchmarks (110Q / 990A)
            </button>
          </div>

          {tab === "analytics" && user?.role !== "candidate" && candidates.length > 0 && (
            <select
              value={selectedCandId ?? ""}
              onChange={(e) => handleCandidateChange(Number(e.target.value))}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 text-sm"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.candidate_code})
                </option>
              ))}
            </select>
          )}
        </div>

        {tab === "analytics" ? (
          report ? (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5">
                  <p className="text-xs text-slate-400">Live Overall Score</p>
                  <p className="text-3xl font-bold mt-1">
                    {report.overall_score_5 !== null ? `${report.overall_score_5}/5.0` : "Pending"}
                  </p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5">
                  <p className="text-xs text-slate-400">Evaluated Responses</p>
                  <p className="text-3xl font-bold mt-1">{report.total_evaluated_responses}</p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5">
                  <p className="text-xs text-slate-400">Identified Skill Gaps</p>
                  <p className="text-sm font-semibold mt-2 text-amber-500">
                    {report.job_skill_gaps.join(", ") || "None"}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
                <h2 className="text-base font-semibold mb-4">Skill-Wise Performance Breakdown</h2>
                {report.skill_breakdown.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No evaluated answers recorded for this candidate yet. Complete an assessment or adaptive interview to populate live skill analytics.
                  </p>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.skill_breakdown}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="skill" />
                        <YAxis domain={[0, 100]} />
                        <Tooltip />
                        <Bar dataKey="percentage" name="Score (%)" fill="#2563eb" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Loading candidate analytics...</p>
          )
        ) : (
          benchmarks && (
            <div className="space-y-6">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{benchmarks.disclaimer}</span>
              </div>

              {/* Dataset split */}
              <div className="grid sm:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-4">
                  <p className="text-xs text-slate-400">Total Dataset</p>
                  <p className="text-2xl font-bold mt-1">
                    {benchmarks.dataset_split.total_questions} Q /{" "}
                    {benchmarks.dataset_split.train_answers + benchmarks.dataset_split.test_answers} A
                  </p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-4">
                  <p className="text-xs text-slate-400">Training Split (80%)</p>
                  <p className="text-2xl font-bold mt-1">
                    {benchmarks.dataset_split.train_questions} Q / {benchmarks.dataset_split.train_answers} A
                  </p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-4">
                  <p className="text-xs text-slate-400">Held-Out Test (20%)</p>
                  <p className="text-2xl font-bold mt-1 text-blue-500">
                    {benchmarks.dataset_split.test_questions} Q / {benchmarks.dataset_split.test_answers} A
                  </p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-4">
                  <p className="text-xs text-slate-400">Best Research Model</p>
                  <p className="text-lg font-bold mt-1 text-emerald-500">Qwen3-4B-Instruct</p>
                </div>
              </div>

              {/* Model comparison chart & table */}
              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
                  <h3 className="text-sm font-semibold mb-4">Model Evaluation Metrics (Held-Out 198 Answers)</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={benchmarks.reported_comparison}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="model" tick={{ fontSize: 10 }} />
                        <YAxis domain={[0, 1]} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="mae" name="MAE (lower better)" fill="#f59e0b" />
                        <Bar dataKey="pearson" name="Pearson r" fill="#2563eb" />
                        <Bar dataKey="spearman" name="Spearman rho" fill="#7c3aed" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
                  <h3 className="text-sm font-semibold mb-3">Hybrid Random Forest Feature Importance</h3>
                  <div className="space-y-3">
                    {benchmarks.hybrid_feature_importance.map((f) => {
                      const pct = Math.round(Number(f.importance) * 1000) / 10;
                      return (
                        <div key={f.feature} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span>{f.feature}</span>
                            <span className="font-mono font-semibold">{pct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <h3 className="text-sm font-semibold mt-6 mb-2">Qwen3 Rubric-Level Metrics (108-answer log)</h3>
                  <table className="w-full text-xs">
                    <thead className="text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-1.5 text-left">Rubric</th>
                        <th className="py-1.5 text-right">MAE</th>
                        <th className="py-1.5 text-right">Pearson</th>
                        <th className="py-1.5 text-right">Spearman</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {benchmarks.qwen_rubric_comparison.map((r) => (
                        <tr key={r.rubric}>
                          <td className="py-1.5 capitalize">{r.rubric}</td>
                          <td className="py-1.5 text-right font-mono">{r.MAE}</td>
                          <td className="py-1.5 text-right font-mono">{r.Pearson}</td>
                          <td className="py-1.5 text-right font-mono">{r.Spearman}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </AppShell>
  );
}
