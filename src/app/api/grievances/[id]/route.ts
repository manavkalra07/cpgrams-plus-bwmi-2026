import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const GRIEVANCE_ID_PATTERN = /^CPG-\d{4}-\d{5}$/;

type SupabaseConfig = { url: string; key: string };

function getConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

function headers(key: string) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!GRIEVANCE_ID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid grievance ID." }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
    }

    const config = getConfig();
    if (!config) {
      return NextResponse.json(
        { error: "Supabase environment variables are not configured." },
        { status: 500 },
      );
    }

    const grievanceResponse = await fetch(
      `${config.url}/rest/v1/grievances?select=*&grievance_id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`,
      { headers: headers(config.key), cache: "no-store" },
    );

    if (!grievanceResponse.ok) {
      console.error("Supabase grievance details error:", await grievanceResponse.text());
      return NextResponse.json({ error: "Failed to fetch grievance." }, { status: 500 });
    }

    const grievances = await grievanceResponse.json();
    const grievance = grievances[0];

    if (!grievance) {
      return NextResponse.json({ error: "Grievance not found." }, { status: 404 });
    }

    const updatesResponse = await fetch(
      `${config.url}/rest/v1/grievance_updates?select=*&grievance_id=eq.${encodeURIComponent(grievance.id)}&order=created_at.asc`,
      { headers: headers(config.key), cache: "no-store" },
    );

    if (!updatesResponse.ok) {
      console.error("Supabase grievance timeline error:", await updatesResponse.text());
      return NextResponse.json({ error: "Failed to fetch grievance timeline." }, { status: 500 });
    }

    const evidenceResponse = await fetch(
      `${config.url}/rest/v1/grievance_evidence?select=id,file_name,content_type,file_size,created_at&grievance_id=eq.${encodeURIComponent(grievance.id)}&order=created_at.desc`,
      { headers: headers(config.key), cache: "no-store" },
    );

    if (!evidenceResponse.ok) {
      console.error("Supabase grievance evidence error:", await evidenceResponse.text());
      return NextResponse.json({ error: "Failed to fetch grievance evidence." }, { status: 500 });
    }

    return NextResponse.json({
      grievance,
      updates: await updatesResponse.json(),
      evidence: await evidenceResponse.json(),
    });
  } catch (error) {
    console.error("GET /api/grievances/[id] error:", error);
    return NextResponse.json({ error: "Failed to fetch grievance details." }, { status: 500 });
  }
}
