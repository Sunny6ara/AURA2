"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Cpu, Send, XCircle } from "lucide-react";
import { AppShell } from "../../../components/AppShell";
import { apiFetch } from "../../../lib/api";

interface EvalResponse {
  id: number;
  candidate_answer: string;
  evaluator_model: string;
  predicted_score: number;
  tfidf_similarity: number;
  semantic_similarity: number;
  concept_coverage: number;
  answer_length: number;
  matched_concepts: string[];
  missing_concepts: string[];
  feedback: string | null;
}

interface SessionQuestion {
  question_id: string;
  question_text: string;
  domain: string;
  topic: string;
  difficulty: string;
  concepts: string[];
  response: EvalResponse | null;
}

interface SessionDetail {
  id: number;
  title: string;
  candidate_id: number;
  candidate_name: string;
  status: string;
  overall_score: number | null;
  answered_count: number;
  question_count: number;
  questions: SessionQuestion[];
}

export default function AssessmentSessionPage() {
  const params = useParams<{ id: string }>();
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [answerText, setAnswerText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSession = async () => {
    if (!params?.id) return;
    const data = await apiFetch<SessionDetail>(`/api/assessments/${params.id}`);
    setSession(data);
    const currentQ = data.questions[activeIdx];
    if (currentQ?.response) {
      setAnswerText(currentQ.response.candidate_answer);
    }
  };

  useEffect(() => {
    loadSession().catch((err) => setError(err instanceof Error ? err.message : "Failed to load session"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params?.id]);

  const selectQuestion = (idx: number) => {
    setActiveIdx(idx);
    const q = session?.questions[idx];
    setAnswerText(q?.response?.candidate_answer || "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !answerText.trim()) return;
    const q = session.questions[activeIdx];
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch(`/api/assessments/${session.id}/submit`, {
        method: "POST",
        body: JSON.stringify({
          question_id: q.question_id,
          candidate_answer: answerText,
        }),
      });
      await loadSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to evaluate answer");
    } finally {
      setSubmitting(false);
    }
  };

  const activeQ = session?.questions[activeIdx];

  return (
    <AppShell
      title={session?.title || "Technical Assessment"}
      subtitle={
        session
          ? `${session.candidate_name} · Progress: ${session.answered_count}/${session.question_count} · Overall ML Score: ${
              session.overall_score !== null ? `${session.overall_score}/5.0` : "Pending"
            }`
          : "Loading session..."
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/assessments"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Assessments
          </Link>
          {session && (
            <Link
              href={`/reports?candidateId=${session.candidate_id}`}
              className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline"
            >
              View Candidate Report →
            </Link>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
            {error}
          </div>
        )}

        {session && activeQ && (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Sidebar Questions */}
            <div className="lg:col-span-4 space-y-2">
              {session.questions.map((q, idx) => (
                <button
                  key={q.question_id}
                  onClick={() => selectQuestion(idx)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    idx === activeIdx
                      ? "bg-blue-600/10 border-blue-500"
                      : "bg-white dark:bg-[#0f172a] border-slate-200 dark:border-slate-800 hover:border-blue-400"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                      Q{idx + 1} · {q.question_id}
                    </span>
                    {q.response ? (
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {q.response.predicted_score.toFixed(2)}/5
                      </span>
                    ) : (
                      <span className="text-slate-400">Unanswered</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                    {q.question_text}
                  </p>
                </button>
              ))}
            </div>

            {/* Active Question & ML Evaluation */}
            <div className="lg:col-span-8 space-y-5">
              <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold">
                    {activeQ.domain}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 capitalize">
                    {activeQ.difficulty}
                  </span>
                  <span className="text-slate-400">{activeQ.topic}</span>
                </div>

                <h2 className="text-lg font-bold leading-snug">{activeQ.question_text}</h2>

                <form onSubmit={handleSubmit} className="space-y-3">
                  <textarea
                    rows={5}
                    required
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                    placeholder="Write a clear technical explanation covering core mechanisms and concepts..."
                    className="w-full p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">
                      Word count: {answerText.trim() ? answerText.trim().split(/\s+/).length : 0}
                    </span>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" />
                      {submitting ? "Evaluating with Hybrid RF..." : "Submit & Evaluate"}
                    </button>
                  </div>
                </form>
              </div>

              {activeQ.response && (
                <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Cpu className="h-4 w-4 text-violet-500" />
                      <span>Live ML Evaluation ({activeQ.response.evaluator_model})</span>
                    </div>
                    <span className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400">
                      {activeQ.response.predicted_score.toFixed(2)} / 5.0
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <p className="text-slate-400">Semantic Sim</p>
                      <p className="font-mono font-bold text-sm mt-0.5">
                        {activeQ.response.semantic_similarity.toFixed(3)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <p className="text-slate-400">TF-IDF Sim</p>
                      <p className="font-mono font-bold text-sm mt-0.5">
                        {activeQ.response.tfidf_similarity.toFixed(3)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <p className="text-slate-400">Concept Coverage</p>
                      <p className="font-mono font-bold text-sm mt-0.5">
                        {Math.round(activeQ.response.concept_coverage * 100)}%
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <p className="text-slate-400">Length (Words)</p>
                      <p className="font-mono font-bold text-sm mt-0.5">
                        {activeQ.response.answer_length}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs">
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Matched: {activeQ.response.matched_concepts.join(", ") || "None"}
                    </span>
                    {activeQ.response.missing_concepts.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-amber-500">
                        <XCircle className="h-3.5 w-3.5" />
                        Missing: {activeQ.response.missing_concepts.join(", ")}
                      </span>
                    )}
                  </div>

                  {activeQ.response.feedback && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                      {activeQ.response.feedback}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
