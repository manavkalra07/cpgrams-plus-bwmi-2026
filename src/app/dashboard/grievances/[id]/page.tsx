"use client";

import Link from "next/link";
import { ChangeEvent, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Clock3, FileText, LoaderCircle, Upload, X } from "lucide-react";

import GrievanceLifecycleActions from "@/components/grievance/GrievanceLifecycleActions";

type Grievance = Record<string, unknown>;
type RecordItem = Record<string, unknown>;

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

function text(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function date(value: unknown) {
  if (typeof value !== "string") return "Not available";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "Not available" : parsed.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function fileSize(size: number) {
  return size < 1024 * 1024 ? `${Math.ceil(size / 1024)} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function GrievanceDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const [grievance, setGrievance] = useState<Grievance | null>(null);
  const [updates, setUpdates] = useState<RecordItem[]>([]);
  const [evidence, setEvidence] = useState<RecordItem[]>([]);
  const [grievanceId, setGrievanceId] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const load = async () => {
      const { id } = await params;
      setGrievanceId(id);
      try {
        const response = await fetch(`/api/grievances/${encodeURIComponent(id)}`, { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "This grievance could not be found.");
        setGrievance(payload.grievance ?? null);
        setUpdates(Array.isArray(payload.updates) ? payload.updates : []);
        setEvidence(Array.isArray(payload.evidence) ? payload.evidence : []);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Something went wrong. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [params]);

  // Re-fetches only the timeline (used after citizen lifecycle actions create
  // new grievance_updates events). Failures here are non-fatal: the page keeps
  // showing the last known timeline instead of erroring the whole view.
  const loadUpdates = async (id: string) => {
    try {
      const response = await fetch(`/api/grievances/${encodeURIComponent(id)}/updates`, { cache: "no-store" });
      const payload = await response.json();
      if (response.ok) setUpdates(Array.isArray(payload.updates) ? payload.updates : []);
    } catch {
      // Keep the existing timeline on refresh failure.
    }
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setUploadError("");
    setUploadSuccess("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    console.info("[file-upload] onChange fired");
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    console.info("[file-upload] file selected:", { name: file.name, type: file.type, size: file.size });
    setUploadError("");
    setUploadSuccess("");
    if (!ALLOWED_TYPES.has(file.type)) {
      setSelectedFile(null);
      setUploadError("Choose a PDF, JPEG, or PNG file.");
      event.currentTarget.value = "";
      return;
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      setSelectedFile(null);
      setUploadError("Choose a file between 1 byte and 10 MB.");
      event.currentTarget.value = "";
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile || !grievanceId || uploading) return;
    setUploading(true);
    setUploadError("");
    setUploadSuccess("");
    const uploadedName = selectedFile.name;
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const response = await fetch(`/api/grievances/${encodeURIComponent(grievanceId)}/evidence`, { method: "POST", body: formData });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Evidence could not be uploaded.");
      if (payload.evidence) setEvidence((current) => [payload.evidence as RecordItem, ...current]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedFile(null);
      setUploadSuccess(`Uploaded ${uploadedName}.`);
    } catch (uploadFailure) {
      setUploadError(uploadFailure instanceof Error ? uploadFailure.message : "Evidence could not be uploaded. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f6f7f4] px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/dashboard" className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-slate-950"><ArrowLeft className="h-4 w-4" /> Back to dashboard</Link>
        {loading ? <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm font-semibold text-slate-500">Loading grievance...</div> : error ? <div className="mt-8 rounded-3xl border border-red-200 bg-red-50 p-8 text-sm font-semibold text-red-700">{error}</div> : grievance ? <>
          <header className="mt-10 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Grievance details</p><h1 className="mt-2 text-3xl font-black tracking-tight">{text(grievance.grievance_id, "Grievance")}</h1><p className="mt-2 text-sm text-slate-500">Submitted {date(grievance.created_at)}</p></div><span className="self-start rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">{text(grievance.status, "Submitted")}</span></header>
          <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8"><h2 className="text-lg font-black">Your grievance</h2><p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-700">{text(grievance.description, "No description provided.")}</p><dl className="mt-7 grid gap-5 border-t border-slate-100 pt-6 sm:grid-cols-2"><div><dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Category</dt><dd className="mt-1 text-sm font-semibold">{text(grievance.category, "Not assigned")}</dd></div><div><dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Authority</dt><dd className="mt-1 text-sm font-semibold">{text(grievance.authority, "Not assigned")}</dd></div><div><dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Location</dt><dd className="mt-1 text-sm font-semibold">{text(grievance.location, "Not provided")}</dd></div><div><dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Last updated</dt><dd className="mt-1 text-sm font-semibold">{date(grievance.updated_at ?? grievance.created_at)}</dd></div></dl><div className="mt-7 border-t border-slate-100 pt-6"><h3 className="text-sm font-black">Expected outcome</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{text(grievance.draft, "No expected outcome provided.")}</p></div></section>
            <div className="space-y-5">
              <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8"><div className="flex items-center gap-3"><Clock3 className="h-5 w-5 text-blue-600" /><h2 className="text-lg font-black">Status timeline</h2></div>{updates.length === 0 ? <p className="mt-8 text-sm text-slate-500">No timeline updates yet.</p> : <div className="mt-7 space-y-6">{updates.map((update, index) => <div key={String(update.id ?? index)} className="flex gap-4"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white"><Check className="h-4 w-4" /></div><div><p className="text-sm font-bold">{text(update.status, "Update")}</p><p className="mt-1 text-xs text-slate-400">{date(update.created_at)}</p><p className="mt-1 text-sm leading-6 text-slate-600">{text(update.message, "No additional message.")}</p></div></div>)}</div>}</section>
              <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8"><h2 className="text-lg font-black">Evidence</h2><p className="mt-1 text-xs text-slate-500">PDF, JPEG, or PNG up to 10 MB.</p><input ref={fileInputRef} id="evidence-file" type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={handleFileChange} disabled={uploading} />{selectedFile ? <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-3"><div className="flex items-start gap-3"><FileText className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-slate-900">{selectedFile.name}</p><p className="mt-1 text-xs text-slate-500">{selectedFile.type} · {fileSize(selectedFile.size)}</p></div><button type="button" onClick={clearSelectedFile} disabled={uploading} className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-900" aria-label="Remove selected evidence"><X className="h-4 w-4" /></button></div><div className="mt-3 flex gap-2"><label htmlFor="evidence-file" className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">Change file</label><button type="button" onClick={() => void handleUpload()} disabled={uploading} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">{uploading ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Uploading...</> : <><Upload className="h-4 w-4" /> Upload evidence</>}</button></div></div> : <label htmlFor="evidence-file" className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 p-4 text-sm font-bold text-slate-700 hover:border-blue-400 hover:bg-blue-50"><Upload className="h-5 w-5 text-blue-600" /> Choose evidence</label>}{uploadError && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{uploadError}</p>}{uploadSuccess && <p role="status" className="mt-3 text-sm font-semibold text-emerald-700">{uploadSuccess}</p>}{evidence.length === 0 ? <p className="mt-5 text-sm text-slate-500">No evidence attached.</p> : <div className="mt-5 space-y-3">{evidence.map((item, index) => <div key={String(item.id ?? index)} className="rounded-xl bg-slate-50 p-3"><p className="text-sm font-bold">{text(item.file_name, "Attached file")}</p><p className="mt-1 text-xs text-slate-500">{text(item.content_type, "File")} · {String(item.file_size ?? 0)} bytes · {date(item.created_at)}</p></div>)}</div>}</section>
            </div>
          </div>
          {grievanceId && grievance && (
            <GrievanceLifecycleActions
              grievanceId={grievanceId}
              status={text(grievance.status, "Submitted")}
              createdAt={
                typeof grievance.created_at === "string" ? grievance.created_at : undefined
              }
              onTimelineChanged={() => void loadUpdates(grievanceId)}
            />
          )}
        </> : null}
      </div>
    </main>
  );
}
