"use client";

import React, { useEffect, useState } from "react";
import { BrainCircuit, Database, MessageSquareCode, Play, Send, Sparkles } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { useAuth } from "../../context/AuthContext";
import { apiFetch } from "../../lib/api";

interface InterviewTurn {
  id: number;
  turn_index: number;
  question_id: string;
  question_text: string;
  domain: string;
  difficulty: string;
  is_follow_up: boolean;
  adaptation_reason: string;
  rag_context: Array<{ source_type: string; source_section: string; score: number; text: string }>;
  candidate_answer: string | null;
  predicted_score: number | null;
  concept_coverage: number | null;
  matched_concepts: string[];
  missing_concepts: string[];
  feedback: string | null;
}

interface InterviewSession {
  id: number;
  candidate_id: number;
  candidate_name: string;
  status: string;
  current_difficulty: string;
  max_turns: number;
  skill_mastery: Record<string, { avg_score: number; count: number }>;
  overall_score: number | null;
  turns: InterviewTurn[];
}

interface CandidateLite {
  id: number;
  candidate_code: string;
  name: string;
}

export default function InterviewPage() {
  const { user } = useAuth();
  const [candidates, setCandidates] = useState<CandidateLite[]>([]);
  const [candidateId, setCandidateId] = useState<number | "">("");
  const [domains, setDomains] = useState<string[]>(["Python", "Machine Learning"]);
  const [startingDifficulty, setStartingDifficulty] = useState("easy");
  const [maxTurns, setMaxTurns] = useState(5);

  const [session, setSession] = useState<InterviewSession | null>(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.role !== "candidate") {
      apiFetch<CandidateLite[]>("/api/candidates")
        .then((res) => {
          setCandidates(res);
          if (res.length > 0) setCandidateId(res[0].id);
        })
        .catch(() => {});
    }
    apiFetch<Array<{ id: number }>>("/api/interviews")
      .then((list) => {
        if (list.length > 0) {
          apiFetch<InterviewSession>(`/api/interviews/${list[0].id}`).then(setSession);
        }
      })
      .catch(() => {});
  }, [user?.role]);

  const startInterview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<InterviewSession>("/api/interviews/start", {
        method: "POST",
        body: JSON.stringify({
          candidate_id: candidateId === "" ? null : Number(candidateId),
          target_domains: domains,
          starting_difficulty: startingDifficulty,
          max_turns: maxTurns,
        }),
      });
      setSession(res);
      setAnswer("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start interview");
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !answer.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<InterviewSession>(`/api/interviews/${session.id}/answer`, {
        method: "POST",
        body: JSON.stringify({ answer }),
      });
      setSession(res);
      setAnswer("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit answer");
    } finally {
      setLoading(false);
    }
  };

  const pendingTurn = session?.turns.find((t) => t.candidate_answer === null);
  const latestTurn = session?.turns[session.turns.length - 1];

  return (
    <AppShell
      title="Adaptive Technical Interview"
      subtitle="Follow-ups, difficulty_transition rules, RAG candidate context & live Hybrid RF scoring"
    >
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Controls & Knowledge State */}
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Play className="h-4 w-4 text-blue-500" /> Configure Adaptive Session
            </h2>

            {user?.role !== "candidate" && candidates.length > 0 && (
              <div>
                <label className="block text-xs text-slate-500 mb-1">Candidate</label>
                <select
                  value={candidateId}
                  onChange={(e) => setCandidateId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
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
              <label className="block text-xs text-slate-500 mb-1.5">Target Domains</label>
              <div className="flex flex-wrap gap-1.5">
                {["Python", "Machine Learning", "Deep Learning", "NLP", "SQL", "DSA"].map((d) => {
                  const active = domains.includes(d);
                  return (
                    <button
                      type="button"
                      key={d}
                      onClick={() =>
                        setDomains((prev) =>
                          prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
                        )
                      }
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        active
                          ? "bg-violet-600 text-white border-violet-600"
                          : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Start Difficulty</label>
                <select
                  value={startingDifficulty}
                  onChange={(e) => setStartingDifficulty(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Max Turns</label>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={maxTurns}
                  onChange={(e) => setMaxTurns(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
            </div>

            <button
              onClick={startInterview}
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold cursor-pointer"
            >
              {loading ? "Starting..." : "Start New Adaptive Interview"}
            </button>
          </div>

          {session && (
            <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <BrainCircuit className="h-4 w-4 text-emerald-500" /> Knowledge State
                </h3>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-500 capitalize">
                  {session.current_difficulty}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Candidate: <b>{session.candidate_name}</b> · Overall:{" "}
                <b>{session.overall_score !== null ? `${session.overall_score}/5.0` : "Pending"}</b>
              </p>

              <div className="space-y-2 pt-1">
                {Object.entries(session.skill_mastery || {}).length === 0 ? (
                  <p className="text-xs text-slate-400">Answer the first question to update skill mastery.</p>
                ) : (
                  Object.entries(session.skill_mastery).map(([dom, stat]) => (
                    <div key={dom} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span>{dom}</span>
                        <span className="font-mono font-semibold">
                          {stat.avg_score}/5 ({Math.round((stat.avg_score / 5) * 100)}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-violet-500"
                          style={{ width: `${Math.min(100, (stat.avg_score / 5) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>

              {latestTurn && latestTurn.rag_context && latestTurn.rag_context.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-semibold flex items-center gap-1.5 text-violet-500">
                    <Database className="h-3.5 w-3.5" /> RAG Context (Current Turn)
                  </p>
                  {latestTurn.rag_context.map((hit, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-300"
                    >
                      <span className="font-semibold text-blue-500">
                        [{hit.source_type} · sim {hit.score}]
                      </span>{" "}
                      <span className="line-clamp-3">{hit.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Conversation Transcript & Active Prompt */}
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between min-h-[540px]">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
              {error}
            </div>
          )}

          {!session ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 py-12">
              <MessageSquareCode className="h-10 w-10 text-blue-500" />
              <h3 className="text-lg font-semibold">No Active Adaptive Interview</h3>
              <p className="text-xs text-slate-500 max-w-md">
                Configure domains and click &ldquo;Start New Adaptive Interview&rdquo; to launch a multi-turn
                session driven by candidate resume RAG context and Hybrid RF scoring.
              </p>
            </div>
          ) : (
            <div className="space-y-5 flex-1">
              {session.turns.map((turn) => (
                <div key={turn.id} className="space-y-3">
                  {/* Adaptation Explainability */}
                  <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/20 text-xs text-blue-700 dark:text-blue-300 flex items-start gap-2">
                    <Sparkles className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">
                        Turn {turn.turn_index} · {turn.domain} ({turn.difficulty}
                        {turn.is_follow_up ? " · Follow-up" : ""}):
                      </span>{" "}
                      {turn.adaptation_reason}
                    </div>
                  </div>

                  {/* Interviewer Question */}
                  <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <p className="text-[11px] font-mono text-slate-400 mb-1">
                      AURA Interviewer · {turn.question_id}
                    </p>
                    <p className="text-sm font-semibold">{turn.question_text}</p>
                  </div>

                  {/* Candidate Answer & Evaluation */}
                  {turn.candidate_answer && (
                    <div className="ml-6 p-4 rounded-2xl bg-blue-600/10 border border-blue-500/20 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          Candidate Response
                        </span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          ML Score: {turn.predicted_score?.toFixed(2)}/5.0 · Coverage:{" "}
                          {Math.round((turn.concept_coverage || 0) * 100)}%
                        </span>
                      </div>
                      <p className="text-sm">{turn.candidate_answer}</p>
                      {turn.feedback && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-blue-500/15">
                          {turn.feedback}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {session && pendingTurn && (
            <form onSubmit={submitAnswer} className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <textarea
                rows={3}
                required
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type candidate answer to evaluate & adapt next question..."
                className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {loading ? "Scoring & Adapting..." : "Submit Answer"}
                </button>
              </div>
            </form>
          )}

          {session && session.status === "completed" && (
            <div className="mt-6 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-sm font-medium">
              Interview completed ({session.turns.length} turns). Overall score: {session.overall_score}/5.0.
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
