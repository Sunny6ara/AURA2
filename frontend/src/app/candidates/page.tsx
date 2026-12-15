"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, FileText, Search, UserCheck } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { useAuth } from "../../context/AuthContext";
import { apiFetch } from "../../lib/api";

export interface CandidateProfile {
  id: number;
  candidate_code: string;
  name: string;
  email: string | null;
  phone: string | null;
  source_resume: string | null;
  skills: string[];
  programming_languages: string[];
  expertise_areas: string[];
  extraction_warnings: string[];
  data_origin: string;
}

export default function CandidatesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [candidates, setCandidates] = useState<CandidateProfile[]>([]);
  const [search, setSearch] = useState("");
  const [skillFilter, setSkillFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.role === "candidate" && user.candidate_id) {
      router.replace(`/candidates/${user.candidate_id}`);
    }
  }, [user, router]);

  const fetchCandidates = async (q = search, sk = skillFilter) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("search", q.trim());
      if (sk.trim()) params.set("skill", sk.trim());
      const res = await apiFetch<CandidateProfile[]>(`/api/candidates?${params.toString()}`);
      setCandidates(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load candidates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCandidates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AppShell
      title="Candidate Management"
      subtitle="Search, filter, and inspect structured candidate skill profiles"
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchCandidates()}
              placeholder="Search by name, code (CAND_001), email, or skill..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-blue-500"
            />
          </div>
          <input
            type="text"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchCandidates()}
            placeholder="Filter exact skill (e.g. python)"
            className="sm:w-56 px-4 py-2.5 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={() => fetchCandidates()}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
          >
            Apply Filter
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-500">Loading candidate profiles...</p>
        ) : candidates.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-8 text-center">
            <p className="text-sm text-slate-500">No candidates matched your filter.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {candidates.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold">
                          {c.candidate_code}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">
                          {c.data_origin === "seed_research" ? "Research Seed" : "Uploaded"}
                        </span>
                      </div>
                      <h2 className="text-lg font-bold mt-2">{c.name}</h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {c.email || "No email extracted"} · {c.phone || "No phone"}
                      </p>
                    </div>
                  </div>

                  {c.extraction_warnings?.length > 0 && (
                    <div className="mt-3 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{c.extraction_warnings[0]}</span>
                    </div>
                  )}

                  <div className="mt-4">
                    <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-2">
                      Extracted Skills ({c.skills.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {c.skills.slice(0, 10).map((sk) => (
                        <span
                          key={sk}
                          className="px-2.5 py-0.5 rounded-full text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                        >
                          {sk}
                        </span>
                      ))}
                      {c.skills.length > 10 && (
                        <span className="px-2 py-0.5 text-xs text-slate-400">
                          +{c.skills.length - 10} more
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <Link
                    href={`/candidates/${c.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <UserCheck className="h-3.5 w-3.5" /> View Full Profile
                  </Link>
                  <Link
                    href={`/reports?candidateId=${c.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" /> Assessment Report
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
