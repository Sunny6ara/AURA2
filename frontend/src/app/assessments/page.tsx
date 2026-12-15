"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ClipboardCheck, Layers, Play, ShieldAlert } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { useAuth } from "../../context/AuthContext";
import { apiFetch } from "../../lib/api";

interface AssessmentSummary {
  id: number;
  title: string;
  candidate_id: number;
  candidate_name: string;
  domains: string[];
  difficulty: string;
  question_count: number;
  answered_count: number;
  status: string;
  overall_score: number | null;
}

interface QuestionBankSummary {
  total_questions: number;
  domains: Array<{ domain: string; count: number }>;
  difficulties: Record<string, number>;
}

interface CandidateLite {
  id: number;
  candidate_code: string;
  name: string;
}

const DEFAULT_DOMAINS = ["Python", "Machine Learning", "Deep Learning", "NLP", "SQL", "DSA"];

export default function AssessmentsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [sessions, setSessions] = useState<AssessmentSummary[]>([]);
  const [summary, setSummary] = useState<QuestionBankSummary | null>(null);
  const [candidates, setCandidates] = useState<CandidateLite[]>([]);

  const [title, setTitle] = useState("Technical Skills Assessment");
  const [selectedDomains, setSelectedDomains] = useState<string[]>(["Python", "Machine Learning"]);
  const [difficulty, setDifficulty] = useState("mixed");
  const [questionCount, setQuestionCount] = useState(5);
  const [selectedCandidateId, setSelectedCandidateId] = useState<number | "">("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<AssessmentSummary[]>("/api/assessments").then(setSessions).catch(() => {});
    apiFetch<QuestionBankSummary>("/api/questions/summary").then(setSummary).catch(() => {});
    if (user?.role !== "candidate") {
      apiFetch<CandidateLite[]>("/api/candidates")
        .then((res) => {
          setCandidates(res);
          if (res.length > 0) setSelectedCandidateId(res[0].id);
        })
        .catch(() => {});
    }
  }, [user?.role]);

  const toggleDomain = (dom: string) => {
    setSelectedDomains((prev) =>
      prev.includes(dom) ? prev.filter((d) => d !== dom) : [...prev, dom]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const created = await apiFetch<{ id: number }>("/api/assessments", {
        method: "POST",
        body: JSON.stringify({
          title,
          candidate_id: selectedCandidateId === "" ? null : Number(selectedCandidateId),
          domains: selectedDomains,
          difficulty,
          question_count: questionCount,
        }),
      });
      router.push(`/assessments/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start assessment");
    } finally {
      setCreating(false);
    }
  };

  const availableDomains = summary?.domains.map((d) => d.domain) || DEFAULT_DOMAINS;

  return (
    <AppShell
      title="Technical Assessments"
      subtitle="Configure domains and difficulty — questions are dynamically selected from the hidden bank when your session begins"
    >
      <div className="space-y-6">
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Create Assessment */}
          <form
            onSubmit={handleCreate}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Play className="h-4 w-4 text-blue-500" /> Launch New Assessment
            </h2>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Assessment Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>

            {user?.role !== "candidate" && candidates.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Candidate</label>
                <select
                  value={selectedCandidateId}
                  onChange={(e) => setSelectedCandidateId(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.candidate_code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                Select Subjects / Domains
              </label>
              <div className="flex flex-wrap gap-1.5">
                {availableDomains.map((d) => {
                  const active = selectedDomains.includes(d);
                  return (
                    <button
                      type="button"
                      key={d}
                      onClick={() => toggleDomain(d)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                        active
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  <option value="mixed">Mixed</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Questions</label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {creating ? "Generating Session..." : "Start Assessment Session"}
            </button>
          </form>

          {/* Existing Assessments */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-emerald-500" /> Assessment Sessions ({sessions.length})
            </h2>
            {sessions.length === 0 ? (
              <p className="text-sm text-slate-500">
                No assessments created yet. Configure your domains on the left and click Start Assessment Session to begin answering questions.
              </p>
            ) : (
              <div className="space-y-3">
                {sessions.map((s) => (
                  <Link
                    key={s.id}
                    href={`/assessments/${s.id}`}
                    className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition-colors"
                  >
                    <div>
                      <p className="font-semibold text-sm">{s.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {s.candidate_name} · {s.answered_count}/{s.question_count} answered · {s.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                        {s.overall_score !== null ? `${s.overall_score}/5.0` : "Open"}
                      </span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Assessment Integrity & Coverage Overview (No question text leakage) */}
        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Layers className="h-4 w-4 text-violet-500" /> Dynamic Question Pool Overview
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <ShieldAlert className="h-3.5 w-3.5" /> Questions remain hidden until selected for a live session
            </span>
          </div>

          <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {(summary?.domains || []).map((d) => (
              <div
                key={d.domain}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                <p className="text-xs font-medium text-slate-500 truncate">{d.domain}</p>
                <p className="text-xl font-bold font-mono mt-1">{d.count}</p>
                <p className="text-[11px] text-slate-400">available items</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
