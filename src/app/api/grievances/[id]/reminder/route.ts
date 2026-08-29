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
// Reminders only make sense while the grievance is still in progress.
const REMINDABLE_STATUSES = new Set([
  "Submitted",
  "Assigned",
  "Under Review",
  "In Progress",
  "Awaiting Information",
]);
// Anti-spam cooldown enforced server-side (not by the client UI).
const REMINDER_COOLDOWN_MS = 72 * 60 * 60 * 1000;

export async function POST(
  _request: Request,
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

    const config = getSupabaseConfig();
    if (!config) {
      return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
    }

    const grievance = await findOwnedGrievance(config, id, user.id);
    if (!grievance) {
      return NextResponse.json({ error: "Grievance not found." }, { status: 404 });
    }

    if (!REMINDABLE_STATUSES.has(grievance.status)) {
      return NextResponse.json(
        { error: "Reminders can only be sent while a grievance is still in progress." },
        { status: 409 },
      );
    }

    // Cooldown check against the most recent reminder event.
    const lastReminderResponse = await fetch(
      `${config.url}/rest/v1/grievance_updates?select=created_at&grievance_id=eq.${grievance.id}&status=eq.Reminder sent&order=created_at.desc&limit=1`,
      { headers: supabaseHeaders(config.key), cache: "no-store" },
    );
    if (!lastReminderResponse.ok) {
      throw new Error(await lastReminderResponse.text());
    }
    const [lastReminder] = (await lastReminderResponse.json()) as {
      created_at: string;
    }[];

    if (lastReminder) {
      const elapsed = Date.now() - new Date(lastReminder.created_at).getTime();
      if (elapsed < REMINDER_COOLDOWN_MS) {
        const hoursLeft = Math.max(
          1,
          Math.ceil((REMINDER_COOLDOWN_MS - elapsed) / (60 * 60 * 1000)),
        );
        return NextResponse.json(
          {
            error: `A reminder was already sent recently. You can send another one in about ${hoursLeft} hour${hoursLeft === 1 ? "" : "s"}.`,
          },
          { status: 429 },
        );
      }
    }

    await insertGrievanceUpdate(
      config,
      grievance.id,
      "Reminder sent",
      "The citizen sent a reminder about this grievance.",
    );
    await insertNotification(
      config,
      user.id,
      grievance.id,
      "reminder_sent",
      `Your reminder for ${id} was recorded. The responsible authority will see it on the grievance timeline.`,
    );

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("POST reminder error:", error);
    return NextResponse.json({ error: "Failed to send reminder." }, { status: 500 });
  }
}
