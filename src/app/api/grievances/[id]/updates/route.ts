import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const GRIEVANCE_ID_PATTERN = /^CPG-\d{4}-\d{5}$/;
const MAX_MESSAGE_LENGTH = 2000;
const CITIZEN_UPDATE_STATUS = "Citizen response";

function getConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

function headers(key: string) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

async function findInternalGrievanceId(
  config: { url: string; key: string },
  publicGrievanceId: string,
  userId: string,
) {
  const response = await fetch(
    `${config.url}/rest/v1/grievances?select=id&grievance_id=eq.${encodeURIComponent(publicGrievanceId)}&user_id=eq.${encodeURIComponent(userId)}`,
    {
      headers: headers(config.key),
    },
  );

  if (!response.ok) {
    throw new Error("Failed to find grievance.");
  }

  const grievances = await response.json();

  if (!grievances.length) {
    return null;
  }

  return grievances[0].id as string;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!GRIEVANCE_ID_PATTERN.test(id)) {
    return NextResponse.json(
      { error: "Invalid grievance ID." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "You must be logged in." },
      { status: 401 },
    );
  }

  const config = getConfig();

  if (!config) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 },
    );
  }

  try {
    const internalGrievanceId = await findInternalGrievanceId(config, id, user.id);

    if (!internalGrievanceId) {
      return NextResponse.json(
        { error: "Grievance not found." },
        { status: 404 },
      );
    }

    const response = await fetch(
      `${config.url}/rest/v1/grievance_updates?select=*&grievance_id=eq.${encodeURIComponent(internalGrievanceId)}&order=created_at.asc`,
      {
        headers: headers(config.key),
      },
    );

    if (!response.ok) {
      console.error("Supabase updates error:", await response.text());

      return NextResponse.json(
        { error: "Failed to fetch updates." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      updates: await response.json(),
    });
  } catch (error) {
    console.error("GET updates error:", error);

    return NextResponse.json(
      { error: "Failed to fetch grievance updates." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!GRIEVANCE_ID_PATTERN.test(id)) {
    return NextResponse.json(
      { error: "Invalid grievance ID." },
      { status: 400 },
    );
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 },
      );
    }

    const { status, message } = body as {
      status?: unknown;
      message?: unknown;
    };

    if (
      typeof status !== "string" ||
      !status.trim() ||
      typeof message !== "string" ||
      !message.trim()
    ) {
      return NextResponse.json(
        { error: "Status and message are required." },
        { status: 400 },
      );
    }

    if (status.trim() !== CITIZEN_UPDATE_STATUS) {
      return NextResponse.json(
        { error: "Only citizen responses can be added through this endpoint." },
        { status: 400 },
      );
    }

    if (message.trim().length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: "Message is too long." },
        { status: 400 },
      );
    }

    const config = getConfig();

    if (!config) {
      return NextResponse.json(
        { error: "Supabase environment variables are not configured." },
        { status: 500 },
      );
    }

    const internalGrievanceId = await findInternalGrievanceId(config, id, user.id);

    if (!internalGrievanceId) {
      return NextResponse.json(
        { error: "Grievance not found." },
        { status: 404 },
      );
    }

    const response = await fetch(
      `${config.url}/rest/v1/grievance_updates`,
      {
        method: "POST",
        headers: {
          ...headers(config.key),
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          grievance_id: internalGrievanceId,
          status: status.trim(),
          message: message.trim(),
        }),
      },
    );

    if (!response.ok) {
      const errorText = await response.text();

      console.error("Supabase update error:", errorText);

      return NextResponse.json(
        { error: "Failed to create update." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        update: (await response.json())[0],
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST update error:", error);

    return NextResponse.json(
      { error: "Failed to create grievance update." },
      { status: 500 },
    );
  }
}