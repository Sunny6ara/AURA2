"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Briefcase,
  ClipboardCheck,
  FileText,
  FileUp,
  MessageSquareCode,
  Sparkles,
  Users,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface RecruiterOverviewPayload {
  user_role: "recruiter";
  kpis: {
    total_candidates: number;
    open_jobs: number;
    question_bank_size: number;
    assessments_count: number;
    interviews_count: number;
    evaluated_answers_count: number;
    average_ml_score_5: number | null;
  };
  primary_job: {
    id: number;
    job_code: string;
    title: string;
  } | null;
  top_candidates: Array<{
    candidate_id: number;
    candidate_code: string;
    candidate_name: string;
    screening_score: number;
    required_skills_score: number;
    assessment_avg_5: number | null;
    skills_count: number;
    missing_required_skills: string[];
  }>;
  top_skills: Array<{ skill: string; candidates: number }>;
  domain_distribution: Array<{ domain: string; count: number }>;
  rag_index: {
    total_chunks: number;
    resume_chunks: number;
    knowledge_chunks: number;
  };
  recent_assessments: Array<{
    id: number;
    title: string;
    candidate_id: number;
    candidate_name: string;
    status: string;
    overall_score: number | null;
  }>;
  recent_interviews: Array<{
    id: number;
    candidate_id: number;
    candidate_name: string;
    status: string;
    current_difficulty: string;
    overall_score: number | null;
  }>;
}

export function RecruiterDashboard({ data }: { data: RecruiterOverviewPayload }) {
  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Candidate Pipeline</span>
            <Users className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-3xl font-bold mt-2">{data.kpis.total_candidates}</p>
          <p className="text-xs text-slate-500 mt-1">{data.rag_index.resume_chunks} indexed resume chunks</p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Open Requisitions</span>
            <Briefcase className="h-4 w-4 text-violet-500" />
          </div>
          <p className="text-3xl font-bold mt-2">{data.kpis.open_jobs}</p>
          <p className="text-xs text-slate-500 mt-1">
            Primary: {data.primary_job?.title || "None"}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Technical Evaluations</span>
            <ClipboardCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-bold mt-2">{data.kpis.evaluated_answers_count}</p>
          <p className="text-xs text-slate-500 mt-1">
            {data.kpis.assessments_count} assessments · {data.kpis.interviews_count} interviews
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pool Mean ML Score</span>
            <Sparkles className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-3xl font-bold mt-2">
            {data.kpis.average_ml_score_5 !== null ? `${data.kpis.average_ml_score_5}/5` : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">Across live evaluated responses</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Link
          href="/resume-analysis"
          className="group rounded-2xl bg-gradient-to-br from-[#0b1120] to-[#172554] text-white p-5 border border-blue-900/50 hover:border-blue-500 transition-all"
        >
          <div className="flex items-center justify-between">
            <FileUp className="h-5 w-5 text-blue-400" />
            <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-white" />
          </div>
          <h3 className="font-semibold mt-3">Ingest Candidate Resume</h3>
          <p className="text-xs text-slate-300 mt-1">Parse PDF resumes & index into RAG evidence store.</p>
        </Link>

        <Link
          href="/jobs"
          className="group rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 hover:border-blue-500 transition-all"
        >
          <div className="flex items-center justify-between">
            <Briefcase className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-blue-500" />
          </div>
          <h3 className="font-semibold mt-3">Screen & Match Candidates</h3>
          <p className="text-xs text-slate-500 mt-1">Run weighted skill coverage + RAG evidence retrieval.</p>
        </Link>

        <Link
          href="/assessments"
          className="group rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 hover:border-violet-500 transition-all"
        >
          <div className="flex items-center justify-between">
            <MessageSquareCode className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-violet-500" />
          </div>
          <h3 className="font-semibold mt-3">Assign Technical Assessment</h3>
          <p className="text-xs text-slate-500 mt-1">110 questions scored live by Hybrid Random Forest.</p>
        </Link>
      </div>

      {/* Candidate Screening Leaderboard + Skill Supply */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">
                Top Candidates{data.primary_job ? ` — ${data.primary_job.title}` : ""}
              </h2>
              <p className="text-xs text-slate-500">Ranked by weighted resume screening score</p>
            </div>
            <Link href="/candidates" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              All Candidates →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Candidate</th>
                  <th className="py-2 pr-3">Screening Fit</th>
                  <th className="py-2 pr-3">ML Eval</th>
                  <th className="py-2 pr-3">Skill Gaps</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {data.top_candidates.map((c) => (
                  <tr key={c.candidate_id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold">{c.candidate_name}</p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {c.candidate_code} · {c.skills_count} skills
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {c.screening_score}%
                    </td>
                    <td className="py-2.5 pr-3 font-mono">
                      {c.assessment_avg_5 !== null ? `${c.assessment_avg_5}/5` : "—"}
                    </td>
                    <td className="py-2.5 pr-3 text-rose-500">
                      {c.missing_required_skills.length > 0 ? c.missing_required_skills.join(", ") : "None"}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                      <Link
                        href={`/candidates/${c.candidate_id}`}
                        className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                      >
                        Profile
                      </Link>
                      <Link
                        href={`/reports?candidateId=${c.candidate_id}`}
                        className="text-violet-600 dark:text-violet-400 hover:underline font-medium"
                      >
                        Report
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-semibold">Candidate Skill Supply</h2>
          <p className="text-xs text-slate-500 mb-4">Most frequent extracted technical skills in pool</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.top_skills} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="skill" width={95} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="candidates" fill="#7c3aed" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Assessments & Interviews */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
          <h3 className="text-sm font-semibold mb-3">Recent Candidate Assessments</h3>
          {data.recent_assessments.length === 0 ? (
            <p className="text-xs text-slate-500">No candidate assessments submitted yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recent_assessments.map((a) => (
                <Link
                  key={a.id}
                  href={`/assessments/${a.id}`}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 hover:border-blue-500 border border-transparent"
                >
                  <div>
                    <p className="text-sm font-medium">{a.title}</p>
                    <p className="text-xs text-slate-500">
                      {a.candidate_name} · {a.status}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    {a.overall_score !== null ? `${a.overall_score}/5` : "Open"}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">Recent Adaptive Interviews</h3>
            <Link href="/reports" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-500">
              <FileText className="h-3.5 w-3.5" /> Reports
            </Link>
          </div>
          {data.recent_interviews.length === 0 ? (
            <p className="text-xs text-slate-500">No adaptive interviews run yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recent_interviews.map((iv) => (
                <Link
                  key={iv.id}
                  href="/interview"
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 hover:border-violet-500 border border-transparent"
                >
                  <div>
                    <p className="text-sm font-medium">
                      Session #{iv.id} · {iv.candidate_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Difficulty: {iv.current_difficulty} · {iv.status}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400">
                    {iv.overall_score !== null ? `${iv.overall_score}/5` : "Active"}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
