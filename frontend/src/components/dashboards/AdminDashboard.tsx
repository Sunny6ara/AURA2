"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Cpu,
  Database,
  FlaskConical,
  Shield,
  Users,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch } from "../../lib/api";

export interface AdminUserItem {
  id: number;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  candidate_id: number | null;
  created_at: string;
}

export interface AdminOverviewPayload {
  user_role: "admin";
  kpis: {
    total_users: number;
    total_candidates: number;
    open_jobs: number;
    question_bank_size: number;
    assessments_count: number;
    interviews_count: number;
    evaluated_answers_count: number;
    average_ml_score_5: number | null;
  };
  user_breakdown: Record<string, number>;
  candidate_origin_breakdown: {
    seed_research: number;
    live_uploaded_or_registered: number;
  };
  system_health: {
    hybrid_rf_status: string;
    embedding_model: string;
    qwen_endpoint_configured: boolean;
    database_engine: string;
  };
  users: AdminUserItem[];
  domain_distribution: Array<{ domain: string; count: number }>;
  rag_index: {
    total_chunks: number;
    resume_chunks: number;
    knowledge_chunks: number;
  };
}

export function AdminDashboard({
  data,
  currentUserId,
}: {
  data: AdminOverviewPayload;
  currentUserId: number;
}) {
  const [users, setUsers] = useState<AdminUserItem[]>(data.users);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const toggleActive = async (uid: number) => {
    setToggleError(null);
    try {
      const res = await apiFetch<{ id: number; is_active: boolean }>(
        `/api/admin/users/${uid}/toggle-active`,
        { method: "PATCH" }
      );
      setUsers((prev) =>
        prev.map((u) => (u.id === res.id ? { ...u, is_active: res.is_active } : u))
      );
    } catch (err) {
      setToggleError(err instanceof Error ? err.message : "Failed to update user status");
    }
  };

  return (
    <div className="space-y-6">
      {/* Governance KPIs */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Registered Accounts</span>
            <Shield className="h-4 w-4 text-violet-500" />
          </div>
          <p className="text-3xl font-bold mt-2">{data.kpis.total_users}</p>
          <p className="text-xs text-slate-500 mt-1">
            {data.user_breakdown.admin || 0} admin · {data.user_breakdown.recruiter || 0} recruiter ·{" "}
            {data.user_breakdown.candidate || 0} candidate
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Candidate Profiles</span>
            <Users className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-3xl font-bold mt-2">{data.kpis.total_candidates}</p>
          <p className="text-xs text-slate-500 mt-1">
            {data.candidate_origin_breakdown.seed_research} research seed ·{" "}
            {data.candidate_origin_breakdown.live_uploaded_or_registered} live
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>RAG Vector Index</span>
            <Database className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-bold mt-2">{data.rag_index.total_chunks}</p>
          <p className="text-xs text-slate-500 mt-1">
            {data.rag_index.resume_chunks} resume · {data.rag_index.knowledge_chunks} knowledge
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Question Bank & ML</span>
            <Cpu className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-3xl font-bold mt-2">{data.kpis.question_bank_size}</p>
          <p className="text-xs text-slate-500 mt-1">
            {data.kpis.evaluated_answers_count} live evaluated answers
          </p>
        </div>
      </div>

      {/* System & ML Runtime + Domain Chart */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Cpu className="h-4 w-4 text-blue-500" /> ML & Infrastructure Health
            </h2>
            <Link
              href="/results"
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline"
            >
              <FlaskConical className="h-3.5 w-3.5" /> Research Benchmarks
            </Link>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-slate-400">Answer Evaluator</p>
              <p className="font-semibold mt-0.5">{data.system_health.hybrid_rf_status}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-slate-400">RAG Embedding Model</p>
              <p className="font-mono font-semibold mt-0.5">{data.system_health.embedding_model}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-slate-400">Remote Qwen3-4B GPU Endpoint</p>
              <p className="font-semibold mt-0.5">
                {data.system_health.qwen_endpoint_configured
                  ? "Configured (AURA_QWEN_ENDPOINT)"
                  : "Not configured (CPU-only mode active)"}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-slate-400">Persistence Engine</p>
              <p className="font-semibold mt-0.5">{data.system_health.database_engine}</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-semibold">Question Bank Domain Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">110 curated technical questions (88 train / 22 test)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.domain_distribution}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="domain" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* User & Role Directory */}
      <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">User & Role Access Directory</h2>
            <p className="text-xs text-slate-500">Live accounts stored in SQLite with role-based isolation</p>
          </div>
        </div>

        {toggleError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
            {toggleError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3 font-medium">{u.full_name}</td>
                  <td className="py-2.5 pr-3 font-mono text-slate-500">{u.email}</td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded-full text-[11px] uppercase font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        u.is_active
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-500/10 text-rose-500"
                      }`}
                    >
                      {u.is_active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="py-2.5 text-right space-x-3 whitespace-nowrap">
                    {u.candidate_id && (
                      <Link
                        href={`/candidates/${u.candidate_id}`}
                        className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                      >
                        Profile
                      </Link>
                    )}
                    {u.id !== currentUserId && (
                      <button
                        onClick={() => toggleActive(u.id)}
                        className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-500 cursor-pointer"
                      >
                        {u.is_active ? "Disable" : "Enable"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
