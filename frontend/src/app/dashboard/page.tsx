"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "../../components/AppShell";
import { AdminDashboard, AdminOverviewPayload } from "../../components/dashboards/AdminDashboard";
import { CandidateDashboard, CandidateOverviewPayload } from "../../components/dashboards/CandidateDashboard";
import { RecruiterDashboard, RecruiterOverviewPayload } from "../../components/dashboards/RecruiterDashboard";
import { useAuth } from "../../context/AuthContext";
import { apiFetch } from "../../lib/api";

type OverviewUnion = CandidateOverviewPayload | RecruiterOverviewPayload | AdminOverviewPayload;

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<OverviewUnion | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setData(null);
    setError(null);
    apiFetch<OverviewUnion>("/api/dashboard/overview")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"));
  }, [user]);

  const title =
    user?.role === "admin"
      ? "Admin Control Center"
      : user?.role === "recruiter"
      ? "Recruiter Talent Hub"
      : "Student / Candidate Dashboard";

  const subtitle =
    user?.role === "admin"
      ? "Platform governance, user roles, ML runtime health, and RAG vector index"
      : user?.role === "recruiter"
      ? "Candidate pipeline, job screening leaderboard, and technical evaluations"
      : "Your private resume profile, readiness checklist, assessments, and scores";

  return (
    <AppShell title={title} subtitle={subtitle}>
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-sm">
          {error}
        </div>
      )}

      {!data ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : data.user_role === "candidate" ? (
        <CandidateDashboard data={data} />
      ) : data.user_role === "recruiter" ? (
        <RecruiterDashboard data={data} />
      ) : (
        <AdminDashboard data={data} currentUserId={user?.id || 0} />
      )}
    </AppShell>
  );
}
