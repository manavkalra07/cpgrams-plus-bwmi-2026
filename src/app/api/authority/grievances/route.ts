import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

function headers(key: string) {
  return { apikey: key, Authorization: `Bearer ${key}` };
}

async function getProfile(url: string, key: string, userId: string) {
  const response = await fetch(
    `${url}/rest/v1/profiles?select=id,role,authority_id&id=eq.${encodeURIComponent(userId)}`,
    { headers: headers(key), cache: "no-store" },
  );
  if (!response.ok) throw new Error("Failed to load user role.");
  return (await response.json())[0] as { role?: string; authority_id?: string } | undefined;
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.json({ error: "You must be logged in." }, { status: 401 });

    const supabaseConfig = config();
    if (!supabaseConfig) return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });

    const profile = await getProfile(supabaseConfig.url, supabaseConfig.key, user.id);
    if (!profile || !["authority", "admin"].includes(profile.role ?? "")) {
      return NextResponse.json({ error: "You do not have permission to access this dashboard." }, { status: 403 });
    }

    const search = new URL(request.url).searchParams;
    const filters = new URLSearchParams({
      select: "*",
      order: "created_at.desc",
      limit: "100",
    });
    const query = search.get("q")?.trim();
    const status = search.get("status")?.trim();
    const category = search.get("category")?.trim();
    if (query && query.length <= 100) {
      const sanitizedQuery = query.replace(/[(),]/g, "");
      filters.set("or", `(grievance_id.ilike.*${sanitizedQuery}*,description.ilike.*${sanitizedQuery}*,category.ilike.*${sanitizedQuery}*)`);
    }
    if (status && /^[\w ]{1,40}$/.test(status)) filters.set("status", `eq.${status}`);
    if (category && /^[\w &-]{1,80}$/.test(category)) filters.set("category", `eq.${category}`);
    if (profile.role === "authority" && profile.authority_id) filters.set("authority_id", `eq.${profile.authority_id}`);

    const response = await fetch(`${supabaseConfig.url}/rest/v1/grievances?${filters}`, { headers: headers(supabaseConfig.key), cache: "no-store" });
    if (!response.ok) {
      console.error("Authority grievance query failed:", await response.text());
      return NextResponse.json({ error: "Failed to fetch authority grievances." }, { status: 500 });
    }
    return NextResponse.json({ grievances: await response.json(), role: profile.role });
  } catch (requestError) {
    console.error("GET /api/authority/grievances error:", requestError);
    return NextResponse.json({ error: "Failed to fetch authority grievances." }, { status: 500 });
  }
}
