import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  findOwnedGrievance,
  getSupabaseConfig,
  insertGrievanceUpdate,
  insertNotification,
  supabaseHeaders,
} from "@/lib/grievances/api";

const GRIEVANCE_ID_PATTERN = /^CPG-\d{4}-\d{5}$/;
const APPEAL_ELIGIBLE_STATUSES = new Set(["Resolved", "Closed"]);
const ACTIVE_APPEAL_STATUSES = ["Submitted", "Under Review"];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!GRIEVANCE_ID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid grievance ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
  }

  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
  }

  try {
    const grievance = await findOwnedGrievance(config, id, user.id);
    if (!grievance) {
      return NextResponse.json({ error: "Grievance not found." }, { status: 404 });
    }

    const response = await fetch(
      `${config.url}/rest/v1/grievance_appeals?select=public_id,reason,expected_outcome,status,resolved_at,created_at&grievance_id=eq.${grievance.id}&order=created_at.desc&limit=10`,
      { headers: supabaseHeaders(config.key), cache: "no-store" },
    );
    if (!response.ok) throw new Error(await response.text());

    return NextResponse.json({ appeals: await response.json() });
  } catch (error) {
    console.error("GET appeals error:", error);
    return NextResponse.json({ error: "Failed to load appeals." }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!GRIEVANCE_ID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid grievance ID." }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      reason?: unknown;
      expectedOutcome?: unknown;
    } | null;

    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
    const expectedOutcome =
      typeof body?.expectedOutcome === "string" ? body.expectedOutcome.trim() : "";

    if (reason.length < 10 || reason.length > 4000) {
      return NextResponse.json(
        { error: "Please describe why you are dissatisfied (10-4000 characters)." },
        { status: 400 },
      );
    }

    if (expectedOutcome.length < 5 || expectedOutcome.length > 2000) {
      return NextResponse.json(
        { error: "Please describe the outcome you expect (5-2000 characters)." },
        { status: 400 },
      );
    }

    const config = getSupabaseConfig();
    if (!config) {
      return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
    }

    const grievance = await findOwnedGrievance(config, id, user.id);
    if (!grievance) {
      return NextResponse.json({ error: "Grievance not found." }, { status: 404 });
    }

    if (!APPEAL_ELIGIBLE_STATUSES.has(grievance.status)) {
      return NextResponse.json(
        { error: "An appeal can only be filed after a resolution has been issued." },
        { status: 409 },
      );
    }

    // Friendly pre-check; the partial unique index in the schema enforces it.
    const activeResponse = await fetch(
      `${config.url}/rest/v1/grievance_appeals?select=public_id&grievance_id=eq.${grievance.id}&status=in.(${ACTIVE_APPEAL_STATUSES.join(",")})`,
      { headers: supabaseHeaders(config.key) },
    );
    if (!activeResponse.ok) throw new Error(await activeResponse.text());
    const [active] = (await activeResponse.json()) as { public_id: string }[];
    if (active) {
      return NextResponse.json(
        { error: `Appeal ${active.public_id} is already being reviewed for this grievance.` },
        { status: 409 },
      );
    }

    const appealResponse = await fetch(`${config.url}/rest/v1/grievance_appeals`, {
      method: "POST",
      headers: { ...supabaseHeaders(config.key, true), Prefer: "return=representation" },
      body: JSON.stringify({
        grievance_id: grievance.id,
        citizen_id: user.id,
        reason,
        expected_outcome: expectedOutcome,
      }),
    });

    if (!appealResponse.ok) {
      console.error("Supabase appeal error:", await appealResponse.text());
      return NextResponse.json({ error: "Failed to submit appeal." }, { status: 500 });
    }

    const [appeal] = (await appealResponse.json()) as { public_id: string }[];

    await insertGrievanceUpdate(
      config,
      grievance.id,
      "Appeal submitted",
      `Appeal ${appeal.public_id} was filed against the resolution.`,
    );
    await insertNotification(
      config,
      user.id,
      grievance.id,
      "appeal_submitted",
      `Appeal ${appeal.public_id} was submitted for ${id}. You will be notified of its progress.`,
    );

    return NextResponse.json({ success: true, appeal }, { status: 201 });
  } catch (error) {
    console.error("POST appeal error:", error);
    return NextResponse.json({ error: "Failed to submit appeal." }, { status: 500 });
  }
}
