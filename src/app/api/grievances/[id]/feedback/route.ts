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
const FEEDBACK_ELIGIBLE_STATUSES = new Set(["Resolved", "Closed"]);
const OUTCOMES = new Set(["yes", "partially", "no"]);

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
      `${config.url}/rest/v1/grievance_feedback?select=rating,outcome,comment,created_at,updated_at&grievance_id=eq.${grievance.id}&citizen_id=eq.${encodeURIComponent(user.id)}`,
      { headers: supabaseHeaders(config.key), cache: "no-store" },
    );
    if (!response.ok) throw new Error(await response.text());

    const [feedback] = (await response.json()) as object[];
    return NextResponse.json({ feedback: feedback ?? null });
  } catch (error) {
    console.error("GET feedback error:", error);
    return NextResponse.json({ error: "Failed to load feedback." }, { status: 500 });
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
      rating?: unknown;
      outcome?: unknown;
      comment?: unknown;
    } | null;

    const rating = body?.rating;
    if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: "Please choose a rating from 1 to 5 stars." }, { status: 400 });
    }

    const outcome = body?.outcome;
    if (typeof outcome !== "string" || !OUTCOMES.has(outcome)) {
      return NextResponse.json(
        { error: "Please tell us whether your issue was resolved." },
        { status: 400 },
      );
    }

    const comment =
      typeof body?.comment === "string" && body.comment.trim()
        ? body.comment.trim()
        : null;
    if (comment && comment.length > 2000) {
      return NextResponse.json({ error: "Comment is too long." }, { status: 400 });
    }

    const config = getSupabaseConfig();
    if (!config) {
      return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
    }

    const grievance = await findOwnedGrievance(config, id, user.id);
    if (!grievance) {
      return NextResponse.json({ error: "Grievance not found." }, { status: 404 });
    }

    if (!FEEDBACK_ELIGIBLE_STATUSES.has(grievance.status)) {
      return NextResponse.json(
        { error: "Feedback can only be submitted once the grievance has been resolved." },
        { status: 409 },
      );
    }

    const payload = {
      grievance_id: grievance.id,
      citizen_id: user.id,
      rating,
      outcome,
      comment,
      updated_at: new Date().toISOString(),
    };

    // One feedback row per grievance (unique constraint): resubmission updates.
    const existingResponse = await fetch(
      `${config.url}/rest/v1/grievance_feedback?select=id&grievance_id=eq.${grievance.id}&citizen_id=eq.${encodeURIComponent(user.id)}`,
      { headers: supabaseHeaders(config.key) },
    );
    if (!existingResponse.ok) throw new Error(await existingResponse.text());
    const [existing] = (await existingResponse.json()) as { id: string }[];

    const saveResponse = await fetch(
      existing
        ? `${config.url}/rest/v1/grievance_feedback?id=eq.${existing.id}`
        : `${config.url}/rest/v1/grievance_feedback`,
      {
        method: existing ? "PATCH" : "POST",
        headers: { ...supabaseHeaders(config.key, true), Prefer: "return=representation" },
        body: JSON.stringify(payload),
      },
    );

    if (!saveResponse.ok) {
      console.error("Supabase feedback error:", await saveResponse.text());
      return NextResponse.json({ error: "Failed to save feedback." }, { status: 500 });
    }

    await insertGrievanceUpdate(
      config,
      grievance.id,
      "Feedback received",
      `The citizen rated the resolution ${rating}/5 (${outcome}).`,
    );
    await insertNotification(
      config,
      user.id,
      grievance.id,
      "feedback_recorded",
      `Your feedback on ${id} was recorded. Thank you for helping improve the platform.`,
    );

    return NextResponse.json({ success: true }, { status: existing ? 200 : 201 });
  } catch (error) {
    console.error("POST feedback error:", error);
    return NextResponse.json({ error: "Failed to save feedback." }, { status: 500 });
  }
}
