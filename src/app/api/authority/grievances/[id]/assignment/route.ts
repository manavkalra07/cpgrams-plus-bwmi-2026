import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ID_PATTERN = /^CPG-\d{4}-\d{5}$/;

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

function headers(key: string, contentType = false) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    ...(contentType ? { "Content-Type": "application/json" } : {}),
  };
}

async function query(url: string, key: string, path: string, init?: RequestInit) {
  const response = await fetch(`${url}/rest/v1/${path}`, init ?? { headers: headers(key) });
  if (!response.ok) throw new Error(await response.text());
  return response;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!ID_PATTERN.test(id)) return NextResponse.json({ error: "Invalid grievance ID." }, { status: 400 });

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "You must be logged in." }, { status: 401 });

    const body = await request.json().catch(() => null) as { assigneeId?: unknown } | null;
    if (!body || typeof body.assigneeId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.assigneeId)) {
      return NextResponse.json({ error: "A valid assignee is required." }, { status: 400 });
    }

    const supabaseConfig = config();
    if (!supabaseConfig) return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
    const { url, key } = supabaseConfig;
    const profileResponse = await query(url, key, `profiles?select=role,authority_id&id=eq.${encodeURIComponent(user.id)}`);
    const actor = (await profileResponse.json())[0] as { role?: string; authority_id?: string } | undefined;
    if (!actor || !["authority", "admin"].includes(actor.role ?? "")) return NextResponse.json({ error: "You do not have permission to assign grievances." }, { status: 403 });

    const grievanceResponse = await query(url, key, `grievances?select=id,authority_id,assigned_to,grievance_id&grievance_id=eq.${encodeURIComponent(id)}`);
    const grievance = (await grievanceResponse.json())[0] as { id: number; authority_id?: string; assigned_to?: string; grievance_id: string } | undefined;
    if (!grievance || (actor.role === "authority" && grievance.authority_id !== actor.authority_id)) return NextResponse.json({ error: "Grievance not found." }, { status: 404 });

    const assigneeResponse = await query(url, key, `profiles?select=id,role,authority_id&id=eq.${encodeURIComponent(body.assigneeId)}`);
    const assignee = (await assigneeResponse.json())[0] as { id: string; role?: string; authority_id?: string } | undefined;
    if (!assignee || !["authority", "admin"].includes(assignee.role ?? "") || (actor.role === "authority" && assignee.authority_id !== actor.authority_id)) {
      return NextResponse.json({ error: "Assignee is not eligible for this grievance." }, { status: 400 });
    }

    await query(url, key, `grievance_assignments?grievance_id=eq.${encodeURIComponent(String(grievance.id))}&ended_at=is.null`, {
      method: "PATCH",
      headers: { ...headers(key, true), Prefer: "return=minimal" },
      body: JSON.stringify({ ended_at: new Date().toISOString() }),
    });
    await query(url, key, `grievances?id=eq.${encodeURIComponent(String(grievance.id))}`, {
      method: "PATCH",
      headers: { ...headers(key, true), Prefer: "return=minimal" },
      body: JSON.stringify({ assigned_to: assignee.id, status: "Assigned" }),
    });
    await query(url, key, "grievance_assignments", {
      method: "POST",
      headers: { ...headers(key, true), Prefer: "return=minimal" },
      body: JSON.stringify({ grievance_id: grievance.id, assignee_id: assignee.id, assigned_by: user.id }),
    });
    await query(url, key, "grievance_updates", {
      method: "POST",
      headers: { ...headers(key, true), Prefer: "return=minimal" },
      body: JSON.stringify({ grievance_id: grievance.id, status: "Assigned", message: "This grievance was assigned to an authority officer." }),
    });
    await query(url, key, "notifications", {
      method: "POST",
      headers: { ...headers(key, true), Prefer: "return=minimal" },
      body: JSON.stringify({ user_id: assignee.id, grievance_id: grievance.id, type: "assignment", message: `Grievance ${grievance.grievance_id} was assigned to you.` }),
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("POST assignment error:", error);
    return NextResponse.json({ error: "Failed to assign grievance." }, { status: 500 });
  }
}
