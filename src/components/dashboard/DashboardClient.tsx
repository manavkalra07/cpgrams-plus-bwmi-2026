"use client";
/* eslint-disable @next/next/no-html-link-for-pages */

import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  FileText,
  HelpCircle,
  KeyRound,
  LogOut,
  MapPin,
  Search,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";

type Grievance = {
  id: string;
  title: string;
  authority: string;
  status: string;
  updated: string;
  detail: string;
};

type Notification = {
  id: number;
  message: string;
  grievance_id?: number | null;
  read_at?: string | null;
};

const statusStyles: Record<string, string> = {
  "Action required": "bg-amber-50 text-amber-700 ring-amber-200",
  "In progress": "bg-blue-50 text-blue-700 ring-blue-200",
  Submitted: "bg-blue-50 text-blue-700 ring-blue-200",
  "Under Review": "bg-blue-50 text-blue-700 ring-blue-200",
  Assigned: "bg-blue-50 text-blue-700 ring-blue-200",
  "Action Taken": "bg-amber-50 text-amber-700 ring-amber-200",
  Resolved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

function formatUpdated(value: string | undefined) {
  if (!value) return "Recently updated";
  const parsed = new Date(value); if (Number.isNaN(parsed.getTime())) return "Recently updated"; return `Updated ${parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;
}

function formatCurrentDate() {
  return new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).toUpperCase();
}

function mapGrievance(value: Record<string, unknown>): Grievance {
  return {
    id: String(value.grievance_id ?? value.id ?? ""),
    title: String(value.title ?? value.description ?? "Untitled grievance"),
    authority: String(value.authority ?? "Authority pending"),
    status: String(value.status ?? "Submitted"),
    updated: formatUpdated(typeof value.updated_at === "string" ? value.updated_at : typeof value.created_at === "string" ? value.created_at : undefined),
    detail: String(value.detail ?? value.description ?? "No update available yet."),
  };
}

export default function DashboardClient() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [activeView, setActiveView] = useState("Overview");
  const [selectedGrievance, setSelectedGrievance] = useState<Grievance | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [showResponse, setShowResponse] = useState(false);
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [updates] = useState<Record<string, unknown>[]>([]);
  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        window.location.href = "/login";
        return;
      }

      setUserEmail(user.email ?? "");

      const fullName =
        typeof user.user_metadata?.full_name === "string" &&
        user.user_metadata.full_name.trim()
          ? user.user_metadata.full_name.trim()
          : user.email?.split("@")[0] ?? "User";

      setUserName(fullName);
    };

    void loadUser();
  }, [supabase.auth]);

  useEffect(() => {
    const loadNotifications = async () => {
      const response = await fetch("/api/notifications");
      if (!response.ok) return;
      const payload = await response.json();
      setNotifications(Array.isArray(payload.notifications) ? payload.notifications : []);
    };
    void loadNotifications();
  }, []);

  const markNotificationRead = async (notification: Notification) => {
    if (!notification.read_at) {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: String(notification.id) }),
      });
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, read_at: new Date().toISOString() } : item));
    }
  };

  useEffect(() => {
    const loadGrievances = async () => {
      try {
        const response = await fetch("/api/grievances");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Failed to load grievances.");
        setGrievances((payload.grievances ?? []).map(mapGrievance));
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : "Failed to load grievances.");
      } finally {
        setLoading(false);
      }
    };
    void loadGrievances();
  }, []);

  const filteredGrievances = grievances.filter((grievance) => {
    const matchesQuery = `${grievance.title} ${grievance.id}`.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === "All statuses" || grievance.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const openGrievance = async (grievance: Grievance) => {
    router.push(`/dashboard/grievances/${encodeURIComponent(grievance.id)}`);
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setLoadError("Failed to sign out. Please try again.");
      return;
    }

    window.location.href = "/login";
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setShowAccountMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const goToOverview = () => {
    setActiveView("Overview");
    setSelectedGrievance(null);
    setShowAccountMenu(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goToGrievances = () => {
    setActiveView("My grievances");
    setSelectedGrievance(null);
    setShowAccountMenu(false);
    window.setTimeout(() => {
      const section = document.getElementById("my-grievances");
      if (section) {
        section.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 0);
  };

  return (
    <main className="min-h-screen bg-[#f6f7f4] text-slate-950">
      <div className="mx-auto flex max-w-[1440px]">
        <aside className="hidden min-h-screen w-64 shrink-0 border-r border-slate-200 bg-white px-6 py-7 lg:block">
          <a href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-sm font-black text-white">C+</span>
            <span className="text-lg font-black tracking-tight">CPGRAMZ<span className="text-blue-600">+</span></span>
          </a>
          <p className="mt-12 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Your space</p>
          <nav className="mt-3 space-y-1">
            {[
              { label: "Overview", icon: <Sparkles className="h-4 w-4" />, onClick: goToOverview },
              { label: "My grievances", icon: <FileText className="h-4 w-4" />, onClick: goToGrievances },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition ${activeView === item.label ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
          <div className="mt-auto pt-48">
            <a href="/help" className="flex items-center gap-3 px-3 py-3 text-sm font-semibold text-slate-600 hover:text-slate-950"><HelpCircle className="h-4 w-4" /> Help centre</a>
          </div>
        </aside>

        <section className="min-w-0 flex-1 px-5 py-5 sm:px-8 lg:px-12 lg:py-8">
          <header className="flex items-center justify-between border-b border-slate-200 pb-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">{formatCurrentDate()}</p>
              <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Good morning, {userName}</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative"><button type="button" onClick={() => setShowNotifications((current) => !current)} className="relative rounded-full border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50" aria-label="Notifications"><Bell className="h-5 w-5" />{notifications.some((item) => !item.read_at) && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-blue-600" />}</button>{showNotifications && <div className="absolute right-0 top-12 z-20 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"><p className="px-2 py-2 text-xs font-bold uppercase tracking-wider text-slate-400">Notifications</p>{notifications.length === 0 ? <p className="px-2 py-4 text-sm text-slate-500">No notifications yet.</p> : notifications.map((notification) => <button key={notification.id} type="button" onClick={() => void markNotificationRead(notification)} className={`block w-full rounded-xl p-3 text-left text-sm ${notification.read_at ? "text-slate-500" : "bg-blue-50 font-semibold text-slate-800"}`}>{notification.message}</button>)}</div>}</div>
              <div ref={accountMenuRef} className="relative block">
                <button type="button" onClick={() => setShowAccountMenu((current) => !current)} aria-haspopup="menu" aria-expanded={showAccountMenu} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-1.5 pr-2.5 transition hover:bg-slate-50 sm:pr-3" >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#dcefe9] text-sm font-bold text-emerald-800">{userName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span>
                  <span className="hidden max-w-[9rem] truncate text-sm font-bold sm:inline">{userName}</span>
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${showAccountMenu ? "rotate-180" : ""}`} />
                </button>
                {showAccountMenu && (
                  <div role="menu" className="absolute right-0 top-12 z-30 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                    <button type="button" role="menuitem" onClick={() => { setActiveView("Profile"); setShowAccountMenu(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50"><UserRound className="h-4 w-4 text-slate-400" /> Profile</button>
                    <button type="button" role="menuitem" onClick={() => { setShowAccountMenu(false); router.push("/reset-password-otp"); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50"><KeyRound className="h-4 w-4 text-slate-400" /> Reset Password</button>
                    <div className="my-1 h-px bg-slate-100" />
                    <button type="button" role="menuitem" onClick={() => { setShowAccountMenu(false); void handleSignOut(); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" /> Sign out</button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <div className="mt-8 flex items-center gap-2 overflow-x-auto lg:hidden">
            {[{ label: "Overview", onClick: goToOverview }, { label: "My grievances", onClick: goToGrievances }].map((item) => <button key={item.label} type="button" onClick={item.onClick} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${activeView === item.label ? "bg-slate-950 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{item.label}</button>)}
          </div>

          {activeView === "Profile" ? (
            <ProfileView
              userName={userName}
              userEmail={userEmail}
              onProfileUpdate={(nextName, nextEmail) => {
                setUserName(nextName);
                setUserEmail(nextEmail);
              }}
            />
          ) : selectedGrievance ? (
            <LiveTrackingView grievance={selectedGrievance} updates={updates} showResponse={showResponse} onBack={() => { setSelectedGrievance(null); setActiveView("My grievances"); }} onResponse={() => setShowResponse(true)} />
          ) : (
            <>
              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                <Metric label="Open grievances" value={String(grievances.filter((item) => item.status !== "Resolved").length).padStart(2, "0")} note="From your account" tone="blue" />
                <Metric label="Average response" value="Live" note="Based on current updates" tone="green" />
                <Metric label="Resolved" value={String(grievances.filter((item) => item.status === "Resolved").length).padStart(2, "0")} note="From your account" tone="amber" />
              </div>

              <div id="my-grievances" className="mt-10 flex scroll-mt-24 flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Your activity</p><h2 className="mt-1 text-2xl font-black tracking-tight">My grievances</h2></div>
                <a href="/grievance" className="flex items-center gap-2 self-start rounded-full bg-slate-950 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-600">Start a grievance <ArrowRight className="h-4 w-4" /></a>
              </div>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <label className="relative flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search grievances" className="w-full rounded-xl border border-slate-200 bg-white px-10 py-3 text-sm outline-none focus:border-blue-400" /></label>
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 outline-none"><option>All statuses</option><option>Action required</option><option>In progress</option><option>Resolved</option></select>
              </div>

              <div className="mt-5 space-y-3">{loading ? <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm font-semibold text-slate-500">Loading grievances...</div> : loadError ? <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-semibold text-red-700">{loadError}</div> : filteredGrievances.map((grievance) => <GrievanceCard key={grievance.id} grievance={grievance} onOpen={() => void openGrievance(grievance)} />)}{!loading && !loadError && filteredGrievances.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><Search className="mx-auto h-7 w-7 text-slate-300" /><p className="mt-3 font-bold">No grievances found</p><p className="mt-1 text-sm text-slate-500">Try a different search or status filter.</p></div>}</div>

              {grievances.find((item) => item.status === "Action required") && <div className="mt-10 rounded-2xl border border-amber-200 bg-[#fff9e8] p-5 sm:p-6"><div className="flex items-start gap-4"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><Bell className="h-5 w-5" /></div><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">Action required</p><h3 className="mt-1 text-lg font-black">An update needs your attention</h3><p className="mt-1 text-sm leading-6 text-slate-600">Open the grievance to review the latest authority request.</p><button type="button" onClick={() => { const grievance = grievances.find((item) => item.status === "Action required"); if (grievance) void openGrievance(grievance); }} className="mt-4 flex items-center gap-2 text-sm font-bold text-slate-950">Open grievance <ArrowRight className="h-4 w-4" /></button></div></div></div>}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value, note, tone }: { label: string; value: string; note: string; tone: string }) {
  const colors = tone === "green" ? "bg-[#e6f2ed] text-emerald-800" : tone === "amber" ? "bg-[#fff3d5] text-amber-800" : "bg-[#eaf0ff] text-blue-800";
  return <div className={`rounded-2xl p-5 ${colors}`}><p className="text-xs font-bold uppercase tracking-wider opacity-70">{label}</p><p className="mt-3 text-3xl font-black tracking-tight">{value}</p><p className="mt-1 text-xs font-semibold opacity-70">{note}</p></div>;
}

function GrievanceCard({ grievance, onOpen }: { grievance: Grievance; onOpen: () => void }) {
  return <button type="button" onClick={onOpen} className="group flex w-full flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg sm:flex-row sm:items-center"><div className="flex-1"><div className="flex flex-wrap items-center gap-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${statusStyles[grievance.status]}`}>{grievance.status}</span><span className="text-xs font-semibold text-slate-400">{grievance.id}</span></div><h3 className="mt-3 text-base font-black text-slate-900">{grievance.title}</h3><p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5" />{grievance.authority}</p></div><div className="flex items-center justify-between gap-4 sm:block sm:text-right"><p className="text-xs font-semibold text-slate-400">{grievance.updated}</p><ArrowRight className="mt-3 ml-auto h-4 w-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-blue-600" /></div></button>;
}

function LiveTrackingView({ grievance, updates, showResponse, onBack, onResponse }: { grievance: Grievance; updates: Record<string, unknown>[]; showResponse: boolean; onBack: () => void; onResponse: () => void }) {
  return <div className="mt-8 max-w-4xl"><button type="button" onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-slate-950"><ArrowLeft className="h-4 w-4" /> Back to grievances</button><div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Grievance detail</p><h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{grievance.title}</h2><p className="mt-2 text-sm font-semibold text-slate-500">{grievance.id} · {grievance.authority}</p></div><span className={`self-start rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${statusStyles[grievance.status] ?? statusStyles.Submitted}`}>{grievance.status}</span></div><div className="mt-8 grid gap-5 lg:grid-cols-[1fr_0.9fr]"><div className="rounded-2xl border border-slate-200 bg-white p-6"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Status timeline</p><div className="mt-6 space-y-6">{updates.length === 0 ? <p className="text-sm text-slate-500">No updates have been recorded yet.</p> : updates.map((update) => { const status = String(update.status ?? "Update"); const createdAt = typeof update.created_at === "string" ? formatUpdated(update.created_at) : "Recently"; return <div key={String(update.id ?? `${status}-${createdAt}`)} className="relative flex gap-4"><div className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white"><Check className="h-4 w-4" /></div><div><p className="text-sm font-bold">{status}</p><p className="mt-1 text-xs text-slate-500">{createdAt}</p><p className="mt-1 text-sm text-slate-600">{String(update.message ?? "")}</p></div></div>; })}</div></div><div className="space-y-4"><div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5"><p className="text-xs font-bold uppercase tracking-wider text-blue-600">Latest update</p><p className="mt-2 text-sm leading-6 text-slate-700">{grievance.detail}</p>{grievance.status === "Action required" && <button type="button" onClick={onResponse} className="mt-4 flex items-center gap-2 text-sm font-bold text-slate-950">Respond to authority <ArrowRight className="h-4 w-4" /></button>}</div>{showResponse && <ResponseForm grievanceId={grievance.id} />}</div></div></div>;
}

function ResponseForm({ grievanceId }: { grievanceId: string }) {
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const response = await fetch(`/api/grievances/${encodeURIComponent(grievanceId)}/updates`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Citizen response", message }),
    });
    if (!response.ok) {
      const payload = await response.json();
      setError(payload.error ?? "Failed to send response.");
      return;
    }
    setSent(true);
  };

  if (sent) return <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm font-semibold text-emerald-800">Your response was added to the grievance.</div>;
  return <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5"><label className="text-sm font-bold">Your response<textarea required value={message} onChange={(event) => setMessage(event.target.value)} rows={4} className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-blue-400" /></label>{error && <p className="mt-3 text-sm font-semibold text-red-700">{error}</p>}<button className="mt-4 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-600">Send response</button></form>;
}

function ProfileView({ userName, userEmail, onProfileUpdate }: { userName: string; userEmail: string; onProfileUpdate: (nextName: string, nextEmail: string) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(() => userName);
  const [draftEmail, setDraftEmail] = useState(() => userEmail);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteStep, setDeleteStep] = useState(1);
  const [deletePassword, setDeletePassword] = useState("");
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const handleSaveProfile = async () => {
    const nextName = draftName.trim();
    const nextEmail = draftEmail.trim();

    if (!nextName) {
      setProfileError("Please enter your name.");
      return;
    }

    setSavingProfile(true);
    setProfileError("");

    const supabase = createClient();
    const updates: { email?: string; data?: { full_name: string } } = {
      data: { full_name: nextName },
    };

    if (nextEmail && nextEmail !== userEmail) {
      updates.email = nextEmail;
    }

    const { error } = await supabase.auth.updateUser(updates);

    if (error) {
      setProfileError(error.message || "Unable to update your profile right now.");
      setSavingProfile(false);
      return;
    }

    setIsEditing(false);
    onProfileUpdate(nextName, nextEmail || userEmail);
    setSavingProfile(false);
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword.trim()) {
      setDeleteError("Please enter your current password to continue.");
      return;
    }

    setDeleteLoading(true);
    setDeleteError("");

    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: deletePassword }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to delete your account.");
      }

      const supabase = createClient();
      const { error: signOutError } = await supabase.auth.signOut();

      if (signOutError) {
        throw new Error("Your account was deleted, but we could not sign you out. Please try again.");
      }

      window.location.href = "/login";
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Failed to delete your account.");
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="mt-8 max-w-2xl">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Account</p>
      <h2 className="mt-2 text-3xl font-black tracking-tight">Your profile</h2>

      <div className="mt-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#dcefe9] text-lg font-black text-emerald-800">
              {userName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
            </span>
            <div>
              <p className="text-lg font-black text-slate-900">{userName}</p>
              <p className="text-sm text-slate-500">{userEmail}</p>
            </div>
          </div>

          {!isEditing && (
            <button
              type="button"
              onClick={() => {
                setProfileError("");
                setIsEditing(true);
              }}
              className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Edit profile
            </button>
          )}
        </div>

        <div className="space-y-5 pt-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Account type</p>
            <p className="mt-1 text-sm font-semibold text-slate-700">Citizen</p>
          </div>

          {isEditing ? (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Full name</label>
                <input
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-400"
                  placeholder="Your full name"
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Email</label>
                <input
                  type="email"
                  value={draftEmail}
                  onChange={(event) => setDraftEmail(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-400"
                  placeholder="your@email.com"
                />
              </div>

              {profileError && <p className="text-sm font-semibold text-red-700">{profileError}</p>}

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setProfileError("");
                    setDraftName(userName);
                    setDraftEmail(userEmail);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveProfile()}
                  disabled={savingProfile}
                  className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {savingProfile ? "Saving..." : "Save profile"}
                </button>
              </div>
            </div>
          ) : null}

          <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-red-700">Delete account</p>
                <p className="mt-1 text-sm text-red-600">This action permanently removes your account and grievance data.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteStep(1);
                  setDeleteError("");
                  setDeletePassword("");
                  setShowDeletePassword(false);
                  setShowDeleteConfirm((current) => !current);
                }}
                className="rounded-xl border border-red-200 bg-white px-3.5 py-2 text-sm font-bold text-red-700 transition hover:bg-red-50"
              >
                Delete account
              </button>
            </div>

            {showDeleteConfirm && (
              <div className="mt-4 rounded-2xl border border-red-200 bg-white p-4">
                {deleteStep === 1 ? (
                  <div className="space-y-4">
                    <p className="text-sm font-semibold text-slate-700">
                      This is a destructive action. Your account, grievance history, and related records will be permanently removed.
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setShowDeleteConfirm(false);
                          setDeleteStep(1);
                          setDeleteError("");
                          setDeletePassword("");
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteStep(2);
                          setDeleteError("");
                        }}
                        className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700"
                      >
                        I understand, continue
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm font-semibold text-slate-700">Please confirm your current password to permanently delete your account.</p>

                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Current password</label>
                      <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                        <input
                          type={showDeletePassword ? "text" : "password"}
                          value={deletePassword}
                          onChange={(event) => setDeletePassword(event.target.value)}
                          className="w-full border-0 bg-transparent text-sm text-slate-800 outline-none"
                          placeholder="Enter your password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowDeletePassword((current) => !current)}
                          className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                        >
                          {showDeletePassword ? "Hide" : "Show"}
                        </button>
                      </div>
                    </div>

                    {deleteError && <p className="text-sm font-semibold text-red-700">{deleteError}</p>}

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteStep(1);
                          setDeleteError("");
                          setDeletePassword("");
                          setShowDeletePassword(false);
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAccount()}
                        disabled={deleteLoading}
                        className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {deleteLoading ? "Deleting..." : "Delete my account"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
