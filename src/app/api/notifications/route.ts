import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

function headers(key: string, json = false) {
  return { apikey: key, Authorization: `Bearer ${key}`, ...(json ? { "Content-Type": "application/json" } : {}) };
}

async function currentUser() {
  const supabase = await createClient();
  return supabase.auth.getUser();
}

export async function GET() {
  try {
    const { data: { user }, error } = await currentUser();
    if (error || !user) return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
    const supabaseConfig = config();
    if (!supabaseConfig) return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
    const response = await fetch(`${supabaseConfig.url}/rest/v1/notifications?select=id,type,message,grievance_id,read_at,created_at&user_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc&limit=50`, { headers: headers(supabaseConfig.key), cache: "no-store" });
    if (!response.ok) throw new Error(await response.text());
    return NextResponse.json({ notifications: await response.json() });
  } catch (error) {
    console.error("GET notifications error:", error);
    return NextResponse.json({ error: "Failed to fetch notifications." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { data: { user }, error } = await currentUser();
    if (error || !user) return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
    const body = await request.json().catch(() => null) as { id?: unknown } | null;
    if (!body || typeof body.id !== "string" || !/^\d+$/.test(body.id)) return NextResponse.json({ error: "A valid notification ID is required." }, { status: 400 });
    const supabaseConfig = config();
    if (!supabaseConfig) return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
    const response = await fetch(`${supabaseConfig.url}/rest/v1/notifications?id=eq.${body.id}&user_id=eq.${encodeURIComponent(user.id)}`, { method: "PATCH", headers: { ...headers(supabaseConfig.key, true), Prefer: "return=minimal" }, body: JSON.stringify({ read_at: new Date().toISOString() }) });
    if (!response.ok) throw new Error(await response.text());
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH notification error:", error);
    return NextResponse.json({ error: "Failed to mark notification as read." }, { status: 500 });
  }
}
