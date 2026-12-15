"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Briefcase,
  CheckCircle2,
  Database,
  FileSearch,
  FileText,
  GraduationCap,
  Layers,
  MessageSquareCode,
  Moon,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

const WORKFLOW_STEPS = [
  { num: "01", title: "Resume Upload", desc: "Candidates upload PDF resumes into an isolated workspace." },
  { num: "02", title: "Resume Analysis", desc: "PyMuPDF + NLP rules extract skills, education, projects & experience." },
  { num: "03", title: "Candidate Profile", desc: "Structured technical skill & expertise profile is persisted." },
  { num: "04", title: "Technical Assessment", desc: "110-question curated bank organized by domain & difficulty." },
  { num: "05", title: "Answer Evaluation", desc: "Hybrid Random Forest scores semantic, TF-IDF, concept coverage & length." },
  { num: "06", title: "Knowledge State", desc: "Tracks per-domain performance, strengths, and concept gaps." },
  { num: "07", title: "Adaptive Interview", desc: "Follow-up & difficulty transitions adapt dynamically to live answers." },
  { num: "08", title: "RAG + Candidate Context", desc: "all-MiniLM-L6-v2 vector retrieval links resume & technical evidence." },
  { num: "09", title: "Final Report", desc: "Generates explainable skill breakdowns & downloadable PDF reports." },
];

const ROLE_PORTALS = [
  {
    icon: GraduationCap,
    badge: "Candidate / Student Portal",
    color: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
    desc: "Private isolated workspace where students upload their own PDF resume, check job fit, complete technical assessments & adaptive interviews, and export their PDF report.",
    highlights: [
      "Strictly private to your own resume & scores",
      "Guided 4-step readiness checklist",
      "Live ML feedback & missing-concept hints",
    ],
  },
  {
    icon: Briefcase,
    badge: "Recruiter Talent Hub",
    color: "text-blue-500 bg-blue-500/10 border-blue-500/20",
    desc: "Manage job requisitions, rank applicants using weighted screening + MiniLM RAG evidence, inspect candidate profiles, and review live evaluation histories.",
    highlights: [
      "Ranked candidate leaderboard per job",
      "Semantic & exact skill-gap breakdown",
      "One-click candidate assessment PDF export",
    ],
  },
  {
    icon: Shield,
    badge: "Admin & Research Governance",
    color: "text-violet-500 bg-violet-500/10 border-violet-500/20",
    desc: "Monitor platform users and roles, inspect ML evaluator & RAG vector index health, and audit offline experimental benchmarks (110 questions / 990 answers).",
    highlights: [
      "User directory & role access governance",
      "Vector store & ML model runtime monitor",
      "Transparent Hybrid RF vs Qwen3 research metrics",
    ],
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070d19] text-slate-900 dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#0b1120]/85 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center shadow-md shadow-blue-900/30">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight">AURA</span>
              <span className="ml-2 hidden sm:inline-block text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-medium">
                Adaptive Recruitment & Assessment
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <a href="#portals" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              Role Portals
            </a>
            <a href="#workflow" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              9-Step Workflow
            </a>
            <a href="#modules" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              ML & RAG Modules
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href={user ? "/dashboard" : "/login"}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-violet-600 text-white hover:opacity-95 shadow-md shadow-blue-900/20 transition-all"
            >
              <span>{user ? "Open Dashboard" : "Sign In / Register"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#0b1120] text-white py-20 sm:py-28 px-4 sm:px-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(37,99,235,0.30),transparent_45%),radial-gradient(circle_at_80%_75%,rgba(124,58,237,0.25),transparent_45%)]" />
        <div className="relative max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-300 text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5" />
              NLP · Machine Learning · RAG · Adaptive Technical Interviews
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Intelligent Hiring Beyond{" "}
              <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
                Keyword Matching
              </span>
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              AURA is a multi-role recruitment and technical assessment SaaS platform uniting PyMuPDF
              resume profiling, MiniLM RAG evidence retrieval, Hybrid Random Forest answer evaluation,
              and adaptive difficulty-transition interviews with explainable PDF reports.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={user ? "/dashboard" : "/login"}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/40 transition-all"
              >
                {user ? "Go to My Dashboard" : "Get Started / Register"} <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#portals"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700 transition-all"
              >
                Explore Role Dashboards
              </a>
            </div>
          </div>

          {/* Right Benchmark Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-200 uppercase tracking-wider">
                  Research Dataset & Model Benchmarks
                </h2>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30">
                  110 Q / 990 A
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700/70">
                  <p className="text-2xl font-bold text-white">792</p>
                  <p className="text-xs text-slate-400">Training Answers (88 Q)</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700/70">
                  <p className="text-2xl font-bold text-blue-400">198</p>
                  <p className="text-xs text-slate-400">Held-Out Test (22 Q)</p>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-800">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-800/90 text-slate-300">
                    <tr>
                      <th className="py-2 px-3">Model</th>
                      <th className="py-2 px-3">MAE ↓</th>
                      <th className="py-2 px-3">Pearson ↑</th>
                      <th className="py-2 px-3">Spearman ↑</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-200">
                    <tr>
                      <td className="py-2 px-3 font-medium">Hybrid Random Forest</td>
                      <td className="py-2 px-3 font-mono">0.7847</td>
                      <td className="py-2 px-3 font-mono">0.7316</td>
                      <td className="py-2 px-3 font-mono">0.7268</td>
                    </tr>
                    <tr className="bg-blue-950/30">
                      <td className="py-2 px-3 font-medium text-blue-300">Qwen3-4B-Instruct</td>
                      <td className="py-2 px-3 font-mono text-emerald-400">0.5545</td>
                      <td className="py-2 px-3 font-mono text-emerald-400">0.8999</td>
                      <td className="py-2 px-3 font-mono text-emerald-400">0.8811</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Offline experimental findings on the 198 held-out test answers—reported transparently
                as research benchmarks rather than live end-to-end validation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Profile Portals */}
      <section id="portals" className="max-w-7xl mx-auto px-4 sm:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-400">
            Role-Isolated Experiences
          </p>
          <h2 className="text-3xl font-bold tracking-tight mt-2">
            Dedicated Dashboards for Every Profile
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            Each role receives a tailored workspace with strict data isolation—candidates see only
            their own resume, assessments, and reports.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {ROLE_PORTALS.map((portal) => {
            const Icon = portal.icon;
            return (
              <div
                key={portal.badge}
                className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between space-y-5"
              >
                <div>
                  <span
                    className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${portal.color}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {portal.badge}
                  </span>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-4 leading-relaxed">
                    {portal.desc}
                  </p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                    {portal.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={user ? "/dashboard" : "/login"}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Open portal <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9-Step Workflow */}
      <section
        id="workflow"
        className="bg-slate-100/80 dark:bg-[#0b1120]/70 border-y border-slate-200 dark:border-slate-800 py-20 px-4 sm:px-8"
      >
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-400">
              End-to-End Pipeline
            </p>
            <h2 className="text-3xl font-bold tracking-tight mt-2">Complete 9-Step Assessment Workflow</h2>
            <p className="text-slate-600 dark:text-slate-400 mt-2">
              Every stage connects directly to your Python ML models, persistent vector index, and SQLite database.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 shadow-sm"
              >
                <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-blue-600/10 text-blue-600 dark:text-blue-400">
                  {step.num}
                </span>
                <h3 className="text-base font-semibold mt-3">{step.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Modules */}
      <section id="modules" className="max-w-7xl mx-auto px-4 sm:px-8 py-20">
        <h2 className="text-3xl font-bold tracking-tight mb-10">Integrated SaaS Modules</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: FileSearch,
              title: "Resume Extraction & Profiling",
              desc: "PyMuPDF text extraction, section detection, contact parsing, and skill extraction with transparent warnings.",
            },
            {
              icon: BrainCircuit,
              title: "Hybrid RF Answer Evaluator",
              desc: "Uses your trained RandomForestRegressor + TF-IDF + MiniLM semantic similarity + concept coverage + length.",
            },
            {
              icon: MessageSquareCode,
              title: "Adaptive Technical Interview",
              desc: "Uses difficulty_transition & follow_up_questions metadata plus live scores to select each next turn.",
            },
            {
              icon: Database,
              title: "Persistent MiniLM RAG",
              desc: "Embeds resume evidence chunks & technical knowledge docs with all-MiniLM-L6-v2 for similarity retrieval.",
            },
            {
              icon: Layers,
              title: "Job Screening & Skill Gaps",
              desc: "Weighted screening (35% required, 20% preferred, 20% projects, 15% experience, 10% certs) + semantic match.",
            },
            {
              icon: FileText,
              title: "Explainable PDF Reports",
              desc: "Export structured candidate assessment reports with skill breakdown, evaluation history, and gaps.",
            },
          ].map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.title}
                className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6"
              >
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600/15 to-violet-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold mt-4">{mod.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  {mod.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800 max-w-7xl mx-auto px-4 sm:px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-blue-500" />
          <span>AURA — Adaptive Unified Recruitment and Assessment System</span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/login" className="hover:text-blue-500 transition-colors">
            Recruiter & Candidate Access
          </Link>
          <span className="inline-flex items-center gap-1">
            <BarChart3 className="h-3.5 w-3.5" /> 110 Questions · 990 Annotated Answers
          </span>
        </div>
      </footer>
    </div>
  );
}
