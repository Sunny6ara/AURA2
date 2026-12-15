"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Code2,
  FileText,
  FileUp,
  FolderGit2,
  Mail,
  Phone,
} from "lucide-react";
import { AppShell } from "../../../components/AppShell";
import { useAuth } from "../../../context/AuthContext";
import { apiFetch } from "../../../lib/api";

interface CandidateDetail {
  id: number;
  candidate_code: string;
  name: string;
  email: string | null;
  phone: string | null;
  source_resume: string | null;
  education: string[];
  skills: string[];
  programming_languages: string[];
  experience: string[];
  projects: string[];
  certifications: string[];
  expertise_areas: string[];
  extraction_warnings: string[];
  data_origin: string;
}

export default function CandidateProfilePage() {
  const { user } = useAuth();
  const params = useParams<{ id: string }>();
  const [cand, setCand] = useState<CandidateDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.id) return;
    apiFetch<CandidateDetail>(`/api/candidates/${params.id}`)
      .then(setCand)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load profile"));
  }, [params?.id]);

  const isCandidate = user?.role === "candidate";

  return (
    <AppShell
      title={isCandidate ? "My Technical Profile" : "Candidate Technical Profile"}
      subtitle="Structured resume extraction, skill inventory & expertise profile"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={isCandidate ? "/dashboard" : "/candidates"}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isCandidate ? "Back to Dashboard" : "Back to Candidates"}
          </Link>

          <div className="flex items-center gap-2">
            {isCandidate && (
              <Link
                href="/resume-analysis"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold"
              >
                <FileUp className="h-3.5 w-3.5" /> Upload / Update Resume
              </Link>
            )}
            {cand && (
              <Link
                href={`/reports?candidateId=${cand.id}`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
              >
                <FileText className="h-3.5 w-3.5" /> View & Export PDF Report
              </Link>
            )}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-sm">
            {error}
          </div>
        )}

        {cand && (
          <div className="space-y-6">
            <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold">
                      {cand.candidate_code}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">
                      {cand.data_origin === "seed_research" ? "Research Seed" : cand.data_origin}
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold mt-2">{cand.name}</h2>
                  <div className="flex flex-wrap gap-4 mt-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5" /> {cand.email || "Not extracted"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" /> {cand.phone || "Not extracted"}
                    </span>
                    <span>Source Resume: {cand.source_resume || "Not uploaded yet"}</span>
                  </div>
                </div>
              </div>

              {cand.extraction_warnings?.length > 0 && (
                <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    {cand.extraction_warnings.map((w, i) => (
                      <p key={i}>{w}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
                    <Code2 className="h-4 w-4 text-blue-500" /> Technical Skills ({cand.skills.length})
                  </h3>
                  {cand.skills.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No skills extracted yet. Upload a PDF resume to populate your technical profile.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {cand.skills.map((s) => (
                        <span
                          key={s}
                          className="px-3 py-1 rounded-full text-xs font-medium bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {cand.programming_languages.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-400 mb-2">Programming Languages</p>
                    <div className="flex flex-wrap gap-2">
                      {cand.programming_languages.map((lang) => (
                        <span
                          key={lang}
                          className="px-2.5 py-1 rounded-lg text-xs font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                        >
                          {lang}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {cand.expertise_areas.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-400 mb-2">Inferred Expertise Areas</p>
                    <div className="flex flex-wrap gap-2">
                      {cand.expertise_areas.map((a) => (
                        <span
                          key={a}
                          className="px-2.5 py-1 rounded-lg text-xs bg-violet-500/10 text-violet-600 dark:text-violet-300"
                        >
                          {a}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
                <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
                  <BookOpen className="h-4 w-4 text-emerald-500" /> Education & Certifications
                </h3>
                {cand.education.length === 0 ? (
                  <p className="text-xs text-slate-500">No education entries extracted.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {cand.education.map((ed, i) => (
                      <li key={i}>• {ed}</li>
                    ))}
                  </ul>
                )}
                {cand.certifications.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-400 mb-2">Certifications</p>
                    <ul className="space-y-1 text-xs">
                      {cand.certifications.map((c, i) => (
                        <li key={i}>• {c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
                <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
                  <FolderGit2 className="h-4 w-4 text-violet-500" /> Projects
                </h3>
                {cand.projects.length === 0 ? (
                  <p className="text-xs text-slate-500">No project entries extracted.</p>
                ) : (
                  <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line">
                    {cand.projects.map((p, i) => (
                      <p key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                        {p}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
                <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
                  <Briefcase className="h-4 w-4 text-amber-500" /> Experience
                </h3>
                {cand.experience.length === 0 ? (
                  <p className="text-xs text-slate-500">No experience entries extracted.</p>
                ) : (
                  <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line">
                    {cand.experience.map((ex, i) => (
                      <p key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                        {ex}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
