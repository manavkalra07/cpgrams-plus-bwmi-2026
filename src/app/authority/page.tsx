"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Search } from "lucide-react";

type Grievance = Record<string, unknown>;

function value(item: Grievance, key: string, fallback = "Not available") {
  const entry = item[key];
  return typeof entry === "string" && entry.trim() ? entry : fallback;
}

function count(grievances: Grievance[], status: string) {
  return grievances.filter((item) => value(item, "status", "Submitted") === status).length;
}

export default function AuthorityDashboard() {
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (status) params.set("status", status);
        const response = await fetch(`/api/authority/grievances?${params}`);
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Unable to load authority grievances.");
        setGrievances(Array.isArray(payload.grievances) ? payload.grievances : []);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Something went wrong.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [query, status]);

  return <main className="min-h-screen bg-[#f6f7f4] px-5 py-8 text-slate-950 sm:px-8"><div className="mx-auto max-w-7xl"><Link href="/dashboard" className="flex items-center gap-2 text-sm font-bold text-slate-500"><ArrowLeft className="h-4 w-4" /> Citizen dashboard</Link><header className="mt-10"><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Operations</p><h1 className="mt-2 text-3xl font-black tracking-tight">Authority dashboard</h1><p className="mt-2 text-sm text-slate-500">Review and act on grievances assigned to your authority.</p></header><div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">{["Submitted", "Assigned", "Under Review", "In Progress", "Resolved", "Closed"].map((item) => <div key={item} className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">{item}</p><p className="mt-2 text-2xl font-black">{count(grievances, item).toString().padStart(2, "0")}</p></div>)}</div><div className="mt-8 flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ID, description, or category" className="w-full rounded-xl border border-slate-200 bg-white px-10 py-3 text-sm outline-none focus:border-blue-400" /></label><select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold"><option value="">All statuses</option>{["Submitted", "Assigned", "Under Review", "In Progress", "Resolved", "Closed"].map((item) => <option key={item}>{item}</option>)}</select></div>{loading ? <div className="mt-5 rounded-2xl bg-white p-12 text-center text-sm font-semibold text-slate-500">Loading authority queue...</div> : error ? <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-semibold text-red-700">{error}</div> : grievances.length === 0 ? <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">No matching grievances.</div> : <div className="mt-5 space-y-3">{grievances.map((grievance, index) => <Link key={String(grievance.id ?? index)} href={`/authority/grievances/${encodeURIComponent(value(grievance, "grievance_id"))}`} className="block rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-300"><div className="flex flex-col justify-between gap-3 sm:flex-row"><div><p className="text-xs font-bold text-blue-600">{value(grievance, "grievance_id")}</p><h2 className="mt-2 font-black">{value(grievance, "category")}</h2><p className="mt-1 line-clamp-2 text-sm text-slate-600">{value(grievance, "description")}</p></div><div className="text-left sm:text-right"><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">{value(grievance, "status", "Submitted")}</span><p className="mt-3 text-xs text-slate-400">{value(grievance, "authority")}</p></div></div></Link>)}</div>}</div></main>;
}
