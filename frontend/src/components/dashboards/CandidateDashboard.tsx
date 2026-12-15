"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Database,
  FileText,
  FileUp,
  MessageSquareCode,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface CandidateOverviewPayload {
  user_role: "candidate";
  profile: {
    id: number;
    candidate_code: string;
    name: string;
    email: string | null;
    source_resume: string | null;
    skills: string[];
    expertise_areas: string[];
    extraction_warnings: string[];
  } | null;
  kpis: {
    skills_count: number;
    open_jobs: number;
    assessments_count: number;
    interviews_count: number;
    evaluated_answers_count: number;
    average_ml_score_5: number | null;
  };
  readiness: {
    has_resume: boolean;
    has_assessment: boolean;
    has_interview: boolean;
    has_evaluated_score: boolean;
    completion_pct: number;
  };
  skill_breakdown: Array<{
    skill: string;
    average_score_5: number;
    percentage: number;
    questions_evaluated: number;
  }>;
  strengths: string[];
  weaknesses: string[];
  job_skill_gaps?: string[];
  job_matches: Array<{
    job_id: number;
    job_code: string;
    title: string;
    screening_score: number;
    missing_required_skills: string[];
  }>;
  rag_index: {
    total_chunks: number;
    resume_chunks: number;
    knowledge_chunks: number;
  };
  recent_assessments: Array<{
    id: number;
    title: string;
    status: string;
    overall_score: number | null;
    created_at: string;
  }>;
  recent_interviews: Array<{
    id: number;
    status: string;
    current_difficulty: string;
    overall_score: number | null;
    created_at: string;
  }>;
}

export function CandidateDashboard({ data }: { data: CandidateOverviewPayload }) {
  const checklist = [
    {
      done: data.readiness.has_resume,
      label: "Upload your PDF resume",
      href: "/resume-analysis",
      cta: "Upload Resume",
    },
    {
      done: data.readiness.has_assessment,
      label: "Take a Technical Assessment",
      href: "/assessments",
      cta: "Start Assessment",
    },
    {
      done: data.readiness.has_interview,
      label: "Complete an Adaptive Interview",
      href: "/interview",
      cta: "Launch Interview",
    },
    {
      done: data.readiness.has_evaluated_score,
      label: "Review & Export Assessment Report",
      href: "/reports",
      cta: "View Report",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome & Readiness Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0b1120] via-[#0f172a] to-[#172554] text-white p-6 sm:p-7 border border-blue-900/50 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-semibold">
              <UserCheck className="h-3.5 w-3.5" />
              Private Candidate Workspace · {data.profile?.candidate_code || "New Profile"}
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Welcome, {data.profile?.name || "Student"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              {data.readiness.has_resume
                ? `Resume "${data.profile?.source_resume || "profile"}" parsed with ${data.kpis.skills_count} extracted skills and ${data.rag_index.resume_chunks} personal RAG evidence chunks.`
                : "Your workspace is completely isolated and fresh. Start by uploading your PDF resume so AURA can extract your skills and personalize your assessments."}
            </p>
          </div>

          <div className="lg:w-64 shrink-0 p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Onboarding Readiness</span>
              <span className="font-mono font-bold text-blue-400">{data.readiness.completion_pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all"
                style={{ width: `${data.readiness.completion_pct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400">Complete all 4 steps to build your PDF report.</p>
          </div>
        </div>
      </div>

      {/* Personal KPI Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>My Extracted Skills</span>
            <Sparkles className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-3xl font-bold mt-2">{data.kpis.skills_count}</p>
          <p className="text-xs text-slate-500 mt-1">
            {data.rag_index.resume_chunks} personal RAG chunks
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>My Assessments</span>
            <ClipboardCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-bold mt-2">{data.kpis.assessments_count}</p>
          <p className="text-xs text-slate-500 mt-1">
            {data.kpis.evaluated_answers_count} ML-evaluated answers
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>My Interviews</span>
            <MessageSquareCode className="h-4 w-4 text-violet-500" />
          </div>
          <p className="text-3xl font-bold mt-2">{data.kpis.interviews_count}</p>
          <p className="text-xs text-slate-500 mt-1">Adaptive technical sessions</p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>My Average Score</span>
            <Award className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-3xl font-bold mt-2">
            {data.kpis.average_ml_score_5 !== null ? `${data.kpis.average_ml_score_5}/5` : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">Hybrid Random Forest score</p>
        </div>
      </div>

      {/* Checklist + Quick Actions */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h3 className="text-base font-semibold">Your Assessment Journey</h3>
          <div className="space-y-3">
            {checklist.map((step) => (
              <div
                key={step.label}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                <div className="flex items-center gap-2.5">
                  {step.done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-400 shrink-0" />
                  )}
                  <span className={`text-xs font-medium ${step.done ? "line-through text-slate-400" : ""}`}>
                    {step.label}
                  </span>
                </div>
                <Link
                  href={step.href}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                >
                  {step.cta} →
                </Link>
              </div>
            ))}
          </div>

          {data.profile && (
            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                href={`/candidates/${data.profile.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                View My Profile
              </Link>
              <Link
                href="/resume-analysis"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500"
              >
                <FileUp className="h-3.5 w-3.5" /> {data.readiness.has_resume ? "Update Resume" : "Upload Resume"}
              </Link>
            </div>
          )}
        </div>

        {/* Personal Skill Breakdown Chart */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold">My Skill Mastery Breakdown</h3>
              <p className="text-xs text-slate-500">Live domain scores from your assessments and interviews</p>
            </div>
            <Link
              href="/results"
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Detailed Analytics →
            </Link>
          </div>

          {data.skill_breakdown.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <ClipboardCheck className="h-8 w-8 text-slate-400 mb-2" />
              <p className="text-sm font-medium">No evaluated skill scores yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Complete a technical assessment or adaptive interview to see your personal Python, ML,
                Deep Learning, NLP, SQL, and DSA scores here.
              </p>
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.skill_breakdown}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="skill" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="percentage" name="Score (%)" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Job Fit + Recent Personal Sessions */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-blue-500" /> My Job Role Fit
            </h3>
            <Link href="/jobs" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              Explore Jobs →
            </Link>
          </div>
          {data.job_matches.length === 0 ? (
            <p className="text-xs text-slate-500">No open jobs available right now.</p>
          ) : (
            <div className="space-y-2.5">
              {data.job_matches.map((jm) => (
                <div
                  key={jm.job_id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">
                      {jm.title} <span className="font-mono text-xs text-slate-400">({jm.job_code})</span>
                    </p>
                    <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                      {jm.screening_score}% fit
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {jm.missing_required_skills.length > 0
                      ? `Missing required skills: ${jm.missing_required_skills.join(", ")}`
                      : "All required skills matched!"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Database className="h-4 w-4 text-violet-500" /> My Recent Activity
            </h3>
            <Link href="/reports" className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline">
              <FileText className="h-3.5 w-3.5" /> PDF Report
            </Link>
          </div>

          {data.recent_assessments.length === 0 && data.recent_interviews.length === 0 ? (
            <p className="text-xs text-slate-500">
              You have not started any assessments or interviews yet. Your history will appear strictly here once you begin.
            </p>
          ) : (
            <div className="space-y-2">
              {data.recent_assessments.map((a) => (
                <Link
                  key={`a-${a.id}`}
                  href={`/assessments/${a.id}`}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 hover:border-blue-500 border border-transparent"
                >
                  <div>
                    <p className="text-sm font-medium">{a.title}</p>
                    <p className="text-xs text-slate-500">Assessment · {a.status}</p>
                  </div>
                  <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                    {a.overall_score !== null ? `${a.overall_score}/5` : "Resume"}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
              {data.recent_interviews.map((iv) => (
                <Link
                  key={`iv-${iv.id}`}
                  href="/interview"
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 hover:border-violet-500 border border-transparent"
                >
                  <div>
                    <p className="text-sm font-medium">Adaptive Interview #{iv.id}</p>
                    <p className="text-xs text-slate-500">
                      Difficulty: {iv.current_difficulty} · {iv.status}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1">
                    {iv.overall_score !== null ? `${iv.overall_score}/5` : "Active"}
                    <ArrowUpRight className="h-3.5 w-3.5" />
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
