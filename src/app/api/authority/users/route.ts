import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  const actorResponse = await fetch(`${url}/rest/v1/profiles?select=role,authority_id&id=eq.${encodeURIComponent(user.id)}`, { headers, cache: "no-store" });
  if (!actorResponse.ok) return NextResponse.json({ error: "Failed to verify your role." }, { status: 500 });
  const actor = (await actorResponse.json())[0] as { role?: string; authority_id?: string } | undefined;
  if (!actor || !["authority", "admin"].includes(actor.role ?? "")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const filter = actor.role === "authority" && actor.authority_id ? `&authority_id=eq.${encodeURIComponent(actor.authority_id)}` : "";
  const response = await fetch(`${url}/rest/v1/profiles?select=id,full_name,authority_id&role=in.(authority,admin)${filter}&order=full_name.asc`, { headers, cache: "no-store" });
  if (!response.ok) return NextResponse.json({ error: "Failed to fetch authority users." }, { status: 500 });
  return NextResponse.json({ users: await response.json() });
}
