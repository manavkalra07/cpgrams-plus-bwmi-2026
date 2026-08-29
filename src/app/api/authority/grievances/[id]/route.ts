import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ID_PATTERN = /^CPG-\d{4}-\d{5}$/;
const STATUSES = new Set(["Submitted", "Under Review", "Assigned", "In Progress", "Awaiting Information", "Resolved", "Closed", "Rejected"]);

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

function headers(key: string, json = false) {
  return { apikey: key, Authorization: `Bearer ${key}`, ...(json ? { "Content-Type": "application/json" } : {}) };
}

async function getActor(url: string, key: string, id: string) {
  const response = await fetch(`${url}/rest/v1/profiles?select=role,authority_id&id=eq.${encodeURIComponent(id)}`, { headers: headers(key), cache: "no-store" });
  if (!response.ok) throw new Error("Failed to load role.");
  return (await response.json())[0] as { role?: string; authority_id?: string } | undefined;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ID_PATTERN.test(id)) return NextResponse.json({ error: "Invalid grievance ID." }, { status: 400 });
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
    const supabaseConfig = config();
    if (!supabaseConfig) return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
    const actor = await getActor(supabaseConfig.url, supabaseConfig.key, user.id);
    if (!actor || !["authority", "admin"].includes(actor.role ?? "")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    const grievanceResponse = await fetch(`${supabaseConfig.url}/rest/v1/grievances?select=*&grievance_id=eq.${encodeURIComponent(id)}`, { headers: headers(supabaseConfig.key), cache: "no-store" });
    if (!grievanceResponse.ok) throw new Error("Failed to load grievance.");
    const grievance = (await grievanceResponse.json())[0] as { id: number; authority_id?: string } | undefined;
    if (!grievance || (actor.role === "authority" && grievance.authority_id !== actor.authority_id)) return NextResponse.json({ error: "Grievance not found." }, { status: 404 });
    const updatesResponse = await fetch(`${supabaseConfig.url}/rest/v1/grievance_updates?select=*&grievance_id=eq.${grievance.id}&order=created_at.asc`, { headers: headers(supabaseConfig.key), cache: "no-store" });
    if (!updatesResponse.ok) throw new Error("Failed to load updates.");
    return NextResponse.json({ grievance, updates: await updatesResponse.json() });
  } catch (error) {
    console.error("GET authority grievance error:", error);
    return NextResponse.json({ error: "Failed to fetch authority grievance." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ID_PATTERN.test(id)) return NextResponse.json({ error: "Invalid grievance ID." }, { status: 400 });
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
    const body = await request.json().catch(() => null) as { status?: unknown; message?: unknown } | null;
    if (!body || typeof body.status !== "string" || !STATUSES.has(body.status) || typeof body.message !== "string" || !body.message.trim() || body.message.trim().length > 2000) return NextResponse.json({ error: "A valid status and message are required." }, { status: 400 });
    const supabaseConfig = config();
    if (!supabaseConfig) return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
    const actor = await getActor(supabaseConfig.url, supabaseConfig.key, user.id);
    if (!actor || !["authority", "admin"].includes(actor.role ?? "")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    const grievanceResponse = await fetch(`${supabaseConfig.url}/rest/v1/grievances?select=id,authority_id&grievance_id=eq.${encodeURIComponent(id)}`, { headers: headers(supabaseConfig.key), cache: "no-store" });
    const grievance = (await grievanceResponse.json())[0] as { id: number; authority_id?: string } | undefined;
    if (!grievance || (actor.role === "authority" && grievance.authority_id !== actor.authority_id)) return NextResponse.json({ error: "Grievance not found." }, { status: 404 });
    const patchResponse = await fetch(`${supabaseConfig.url}/rest/v1/grievances?id=eq.${grievance.id}`, { method: "PATCH", headers: { ...headers(supabaseConfig.key, true), Prefer: "return=minimal" }, body: JSON.stringify({ status: body.status }) });
    if (!patchResponse.ok) throw new Error(await patchResponse.text());
    const updateResponse = await fetch(`${supabaseConfig.url}/rest/v1/grievance_updates`, { method: "POST", headers: { ...headers(supabaseConfig.key, true), Prefer: "return=minimal" }, body: JSON.stringify({ grievance_id: grievance.id, status: body.status, message: body.message.trim() }) });
    if (!updateResponse.ok) throw new Error(await updateResponse.text());
    return NextResponse.json({ success: true });
  } catch (requestError) {
    console.error("PATCH authority grievance error:", requestError);
    return NextResponse.json({ error: "Failed to update grievance." }, { status: 500 });
  }
}
