"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  ClipboardCheck,
  FileText,
  FileUp,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareCode,
  Moon,
  ShieldCheck,
  Sun,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Array<"admin" | "recruiter" | "candidate">;
}

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070d19] text-slate-200">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          <p className="text-sm text-slate-400">Loading AURA workspace...</p>
        </div>
      </div>
    );
  }

  const navItems: NavItem[] = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ["admin", "recruiter", "candidate"] },
    { label: "Candidate Pool", href: "/candidates", icon: Users, roles: ["admin", "recruiter"] },
    ...(user.role === "candidate" && user.candidate_id
      ? [{ label: "My Profile", href: `/candidates/${user.candidate_id}`, icon: UserCircle2, roles: ["candidate"] as Array<"candidate"> }]
      : []),
    { label: user.role === "candidate" ? "Upload Resume" : "Resume Analysis", href: "/resume-analysis", icon: FileUp, roles: ["admin", "recruiter", "candidate"] },
    { label: user.role === "candidate" ? "Open Jobs & Fit" : "Jobs & Matching", href: "/jobs", icon: Briefcase, roles: ["admin", "recruiter", "candidate"] },
    { label: "Assessments", href: "/assessments", icon: ClipboardCheck, roles: ["admin", "recruiter", "candidate"] },
    { label: "Adaptive Interview", href: "/interview", icon: MessageSquareCode, roles: ["admin", "recruiter", "candidate"] },
    { label: user.role === "candidate" ? "My Results & Research" : "Analytics & Research", href: "/results", icon: BarChart3, roles: ["admin", "recruiter", "candidate"] },
    { label: user.role === "candidate" ? "My Report (PDF)" : "Reports (PDF)", href: "/reports", icon: FileText, roles: ["admin", "recruiter", "candidate"] },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(user.role));

  const roleBadgeClass =
    user.role === "admin"
      ? "bg-violet-500/15 text-violet-300 border-violet-500/30"
      : user.role === "recruiter"
      ? "bg-blue-500/15 text-blue-300 border-blue-500/30"
      : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";

  const roleDisplayName =
    user.role === "admin" ? "Administrator" : user.role === "recruiter" ? "Recruiter" : "Candidate";

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0b1120] text-slate-100 border-r border-slate-800/80">
      <div className="px-5 py-5 border-b border-slate-800/80 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-900/40">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="font-bold tracking-tight text-lg text-white">AURA</span>
            <p className="text-[10px] uppercase tracking-widest text-blue-400 font-medium">
              {roleDisplayName} Portal
            </p>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {visibleNav.map((item) => {
          const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                active
                  ? "bg-gradient-to-r from-blue-600/90 to-violet-600/80 text-white shadow-md shadow-blue-950/40"
                  : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 space-y-3">
        <div className="px-3 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
          <p className="text-xs font-semibold text-white truncate">{user.full_name}</p>
          <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          <span
            className={`mt-1.5 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${roleBadgeClass}`}
          >
            {roleDisplayName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-slate-800/80 hover:bg-slate-800 text-slate-200 transition-colors cursor-pointer"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === "dark" ? "Light" : "Dark"}</span>
          </button>
          <button
            onClick={() => {
              logout();
              router.push("/login");
            }}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-slate-800/80 hover:bg-rose-950/70 hover:text-rose-200 text-slate-300 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070d19] text-slate-900 dark:text-slate-100">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{SidebarContent}</div>
          <div className="flex-1 bg-black/60" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/85 dark:bg-[#0b1120]/85 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">{title}</h1>
              {subtitle && (
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Hybrid RF + MiniLM RAG
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
