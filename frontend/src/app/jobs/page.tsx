"use client";

import React, { useEffect, useState } from "react";
import { Briefcase, CheckCircle2, Plus, Sparkles, XCircle } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { useAuth } from "../../context/AuthContext";
import { apiFetch } from "../../lib/api";

interface JobItem {
  id: number;
  job_code: string;
  title: string;
  department: string;
  description: string;
  required_skills: string[];
  preferred_skills: string[];
  experience_level: string;
  status: string;
}

interface MatchedCandidate {
  rank: number;
  candidate_id: number;
  candidate_code: string;
  candidate_name: string;
  screening_score: number;
  required_skills_score: number;
  preferred_skills_score: number;
  projects_evidence: number;
  experience_evidence: number;
  certifications_evidence: number;
  matched_required_skills: string[];
  missing_required_skills: string[];
  rag_evidence: Array<{ source_section: string; score: number; text: string }>;
}

export default function JobsPage() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [matches, setMatches] = useState<MatchedCandidate[]>([]);
  const [loadingMatch, setLoadingMatch] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("AI & Engineering");
  const [description, setDescription] = useState("");
  const [reqSkills, setReqSkills] = useState("python, machine learning, sql");
  const [prefSkills, setPrefSkills] = useState("pytorch, fastapi, docker");

  const loadJobs = async () => {
    const res = await apiFetch<JobItem[]>("/api/jobs");
    setJobs(res);
    if (res.length > 0 && selectedJobId === null) {
      runMatch(res[0].id);
    }
  };

  useEffect(() => {
    loadJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runMatch = async (jobId: number) => {
    setSelectedJobId(jobId);
    setLoadingMatch(true);
    try {
      const data = await apiFetch<{ candidates: MatchedCandidate[] }>(
        `/api/jobs/${jobId}/match-candidates`
      );
      setMatches(data.candidates);
    } finally {
      setLoadingMatch(false);
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/jobs", {
      method: "POST",
      body: JSON.stringify({
        title,
        department,
        description,
        required_skills: reqSkills.split(",").map((s) => s.trim()).filter(Boolean),
        preferred_skills: prefSkills.split(",").map((s) => s.trim()).filter(Boolean),
      }),
    });
    setShowCreate(false);
    setTitle("");
    setDescription("");
    await loadJobs();
  };

  const isStaff = user?.role === "admin" || user?.role === "recruiter";

  return (
    <AppShell
      title="Job Management & Screening"
      subtitle="Weighted skill matching (35% req, 20% pref, 20% projects, 15% exp, 10% certs) + RAG evidence"
    >
      <div className="space-y-6">
        {isStaff && (
          <div className="flex justify-end">
            <button
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" /> {showCreate ? "Cancel" : "Create Job Position"}
            </button>
          </div>
        )}

        {showCreate && (
          <form
            onSubmit={handleCreateJob}
            className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold">New Job Requisition</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Job Title (e.g. NLP Research Engineer)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
              />
              <input
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Department"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Role description..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
            />
            <div className="grid sm:grid-cols-2 gap-4">
              <input
                value={reqSkills}
                onChange={(e) => setReqSkills(e.target.value)}
                placeholder="Required skills (comma-separated)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
              />
              <input
                value={prefSkills}
                onChange={(e) => setPrefSkills(e.target.value)}
                placeholder="Preferred skills (comma-separated)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold cursor-pointer"
            >
              Save Job
            </button>
          </form>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Jobs List */}
          <div className="lg:col-span-4 space-y-3">
            {jobs.map((job) => (
              <button
                key={job.id}
                onClick={() => runMatch(job.id)}
                className={`w-full text-left rounded-2xl p-5 border transition-all cursor-pointer ${
                  selectedJobId === job.id
                    ? "bg-blue-600/10 border-blue-500"
                    : "bg-white dark:bg-[#0f172a] border-slate-200 dark:border-slate-800 hover:border-blue-400"
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                    {job.job_code}
                  </span>
                  <Briefcase className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="font-bold text-base mt-1">{job.title}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{job.description}</p>
                <div className="flex flex-wrap gap-1 mt-3">
                  {job.required_skills.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-md text-[11px] bg-slate-100 dark:bg-slate-800"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>

          {/* Candidate Matching Results */}
          <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-500" /> Candidate Screening & RAG Match Ranking
              </h2>
            </div>

            {loadingMatch ? (
              <p className="text-sm text-slate-500">Computing skill coverage and MiniLM RAG similarity...</p>
            ) : matches.length === 0 ? (
              <p className="text-sm text-slate-500">Select a job to evaluate candidate fit.</p>
            ) : (
              <div className="space-y-4">
                {matches.map((m) => (
                  <div
                    key={m.candidate_id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs text-slate-400 mr-2">#{m.rank}</span>
                        <span className="font-bold text-base">{m.candidate_name}</span>
                        <span className="ml-2 text-xs font-mono text-blue-500">{m.candidate_code}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-lg font-bold text-blue-600 dark:text-blue-400">
                          {m.screening_score}%
                        </span>
                        <p className="text-[11px] text-slate-500">Weighted Screening Score</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-400">Required:</span>{" "}
                        <span className="font-semibold">{m.required_skills_score}%</span>
                      </div>
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-400">Preferred:</span>{" "}
                        <span className="font-semibold">{m.preferred_skills_score}%</span>
                      </div>
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-400">Projects:</span>{" "}
                        <span className="font-semibold">{m.projects_evidence}%</span>
                      </div>
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-400">Experience:</span>{" "}
                        <span className="font-semibold">{m.experience_evidence}%</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs">
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Matched: {m.matched_required_skills.join(", ") || "None"}
                      </span>
                      {m.missing_required_skills.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-rose-500">
                          <XCircle className="h-3.5 w-3.5" />
                          Skill Gaps: {m.missing_required_skills.join(", ")}
                        </span>
                      )}
                    </div>

                    {m.rag_evidence?.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                        <p className="text-[11px] font-semibold text-slate-400 mb-1">
                          Top Retrieved Resume Evidence
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          [{m.rag_evidence[0].source_section} · sim {m.rag_evidence[0].score}]{" "}
                          {m.rag_evidence[0].text}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
