import { NextResponse } from "next/server";
import { getAuthorityById, routeGrievance } from "@/lib/grievances/routing";
import { createClient } from "@/lib/supabase/server";

const MAX_DESCRIPTION_LENGTH = 5000;
const LOCATION_PATTERN = /^[\w\s,.'#/-]{2,200}$/;

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  return url && key ? { url, key } : null;
}

function supabaseHeaders(key: string) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

function createGrievanceId() {
  return `CPG-${new Date().getFullYear()}-${Math.floor(
    10000 + Math.random() * 90000,
  )}`;
}

/* -------------------------------------------------------------------------- */
/* POST - Create grievance                                                    */
/* -------------------------------------------------------------------------- */

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be logged in to submit a grievance." },
        { status: 401 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON." },
        { status: 400 },
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 },
      );
    }

    const { description, location, draft, authorityId } = body as {
      description?: unknown;
      location?: unknown;
      draft?: unknown;
      authorityId?: unknown;
    };

    if (typeof description !== "string" || !description.trim()) {
      return NextResponse.json(
        { error: "Description is required." },
        { status: 400 },
      );
    }

    if (description.trim().length > MAX_DESCRIPTION_LENGTH) {
      return NextResponse.json(
        { error: "Description is too long." },
        { status: 400 },
      );
    }

    if (
      location !== undefined &&
      location !== null &&
      (typeof location !== "string" ||
        !LOCATION_PATTERN.test(location.trim()))
    ) {
      return NextResponse.json(
        { error: "Location format is invalid." },
        { status: 400 },
      );
    }

    if (
      draft !== undefined &&
      draft !== null &&
      typeof draft !== "string"
    ) {
      return NextResponse.json(
        { error: "Draft must be text." },
        { status: 400 },
      );
    }

    const grievanceId = createGrievanceId();

    /*
     * The client may explicitly select one of the recommended authorities.
     * The submitted ID is validated against the known authority allowlist.
     * If no authority is supplied, the server-side routing rules are used.
     */
    const requestedAuthorityId =
      typeof authorityId === "string" && authorityId.trim()
        ? authorityId.trim()
        : null;

    const route = requestedAuthorityId
      ? getAuthorityById(requestedAuthorityId)
      : routeGrievance(
          `${description.trim()} ${
            typeof draft === "string" ? draft : ""
          }`,
        );

    if (!route) {
      return NextResponse.json(
        { error: "The selected authority is not a valid option." },
        { status: 400 },
      );
    }

    const config = getSupabaseConfig();

    if (!config) {
      return NextResponse.json(
        {
          error:
            "Supabase environment variables are not configured.",
        },
        { status: 500 },
      );
    }

    const supabaseResponse = await fetch(
      `${config.url}/rest/v1/grievances`,
      {
        method: "POST",
        headers: {
          ...supabaseHeaders(config.key),
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          user_id: user.id,
          grievance_id: grievanceId,
          description: description.trim(),
          location: location ?? null,
          draft: draft ?? null,
          status: "Submitted",
          category: route.category,
          authority: route.authority,
          authority_id: route.authorityId,
        }),
      },
    );

    if (!supabaseResponse.ok) {
      const errorText = await supabaseResponse.text();

      console.error(
        "Supabase grievance error:",
        errorText,
      );

      return NextResponse.json(
        { error: "Failed to create grievance." },
        { status: 500 },
      );
    }

    const grievances = await supabaseResponse.json();

    const createdGrievance = grievances[0];

    if (!createdGrievance?.id) {
      return NextResponse.json(
        {
          error:
            "Grievance was created but its database ID was not returned.",
        },
        { status: 500 },
      );
    }

    /* Create initial status update */
    const updateResponse = await fetch(
      `${config.url}/rest/v1/grievance_updates`,
      {
        method: "POST",
        headers: {
          ...supabaseHeaders(config.key),
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          grievance_id: createdGrievance.id,
          status: "Submitted",
          message:
            "Your grievance was submitted successfully.",
        }),
      },
    );

    if (!updateResponse.ok) {
      console.error(
        "Failed to create initial grievance update:",
        await updateResponse.text(),
      );
    }

    /* Create notification */
    const notificationResponse = await fetch(
      `${config.url}/rest/v1/notifications`,
      {
        method: "POST",
        headers: {
          ...supabaseHeaders(config.key),
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          user_id: user.id,
          grievance_id: createdGrievance.id,
          type: "grievance_submitted",
          message: `Grievance ${grievanceId} was submitted successfully.`,
        }),
      },
    );

    if (!notificationResponse.ok) {
      console.error(
        "Failed to create grievance notification:",
        await notificationResponse.text(),
      );
    }

    return NextResponse.json(
      {
        success: true,
        grievance: createdGrievance,
        route,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(
      "POST /api/grievances error:",
      error,
    );

    return NextResponse.json(
      { error: "Failed to create grievance." },
      { status: 500 },
    );
  }
}

/* -------------------------------------------------------------------------- */
/* GET - Fetch current user's grievances                                      */
/* -------------------------------------------------------------------------- */

export async function GET(request: Request) {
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

    const config = getSupabaseConfig();

    if (!config) {
      return NextResponse.json(
        {
          error:
            "Supabase environment variables are not configured.",
        },
        { status: 500 },
      );
    }

    const search = new URL(request.url).searchParams;

    const filters = new URLSearchParams({
      select: "*",
      user_id: `eq.${user.id}`,
      order: "created_at.desc",
      limit: "100",
    });

    const query = search
      .get("q")
      ?.trim()
      .replace(/[(),]/g, "");

    const status = search.get("status")?.trim();
    const category = search.get("category")?.trim();

    if (query && query.length <= 100) {
      filters.set(
        "or",
        `(grievance_id.ilike.*${query}*,description.ilike.*${query}*,category.ilike.*${query}*,authority.ilike.*${query}*)`,
      );
    }

    if (
      status &&
      /^[\w ]{1,40}$/.test(status)
    ) {
      filters.set(
        "status",
        `eq.${status}`,
      );
    }

    if (
      category &&
      /^[\w &-]{1,80}$/.test(category)
    ) {
      filters.set(
        "category",
        `eq.${category}`,
      );
    }

    const supabaseResponse = await fetch(
      `${config.url}/rest/v1/grievances?${filters.toString()}`,
      {
        method: "GET",
        headers: supabaseHeaders(config.key),
        cache: "no-store",
      },
    );

    if (!supabaseResponse.ok) {
      console.error(
        "Failed to fetch grievances:",
        await supabaseResponse.text(),
      );

      return NextResponse.json(
        { error: "Failed to fetch grievances." },
        { status: 500 },
      );
    }

    const grievances = await supabaseResponse.json();

    return NextResponse.json({
      success: true,
      grievances,
    });
  } catch (error) {
    console.error(
      "GET /api/grievances error:",
      error,
    );

    return NextResponse.json(
      { error: "Failed to fetch grievances." },
      { status: 500 },
    );
  }
}

/* -------------------------------------------------------------------------- */
/* DELETE - Delete current user's grievance                                   */
/* -------------------------------------------------------------------------- */

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();

    /* 1. Verify logged-in user */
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

    const config = getSupabaseConfig();

    if (!config) {
      return NextResponse.json(
        {
          error:
            "Supabase environment variables are not configured.",
        },
        { status: 500 },
      );
    }

    /*
     * Accept either:
     *
     * /api/grievances?id=<database UUID>
     *
     * OR
     *
     * /api/grievances?grievance_id=CPG-2026-12345
     */
    const search = new URL(request.url).searchParams;

    const databaseId = search
      .get("id")
      ?.trim();

    const publicGrievanceId = search
      .get("grievance_id")
      ?.trim();

    if (!databaseId && !publicGrievanceId) {
      return NextResponse.json(
        { error: "Grievance ID is required." },
        { status: 400 },
      );
    }

    /* 2. Find grievance AND verify ownership */

    const filters = new URLSearchParams({
      select: "id,grievance_id,user_id",
      user_id: `eq.${user.id}`,
      limit: "1",
    });

    if (databaseId) {
      filters.set(
        "id",
        `eq.${databaseId}`,
      );
    } else {
      filters.set(
        "grievance_id",
        `eq.${publicGrievanceId}`,
      );
    }

    const grievanceResponse = await fetch(
      `${config.url}/rest/v1/grievances?${filters.toString()}`,
      {
        method: "GET",
        headers: supabaseHeaders(config.key),
        cache: "no-store",
      },
    );

    if (!grievanceResponse.ok) {
      console.error(
        "Failed to find grievance:",
        await grievanceResponse.text(),
      );

      return NextResponse.json(
        { error: "Failed to find grievance." },
        { status: 500 },
      );
    }

    const grievances = (await grievanceResponse.json()) as {
      id: string;
      grievance_id: string;
      user_id: string;
    }[];

    if (grievances.length === 0) {
      return NextResponse.json(
        { error: "Grievance not found." },
        { status: 404 },
      );
    }

    const grievance = grievances[0];

    const grievanceDbId = grievance.id;

    /*
     * 3. Delete dependent records first.
     *
     * grievance_feedback is intentionally NOT included here.
     *
     * Your current database schema has a type mismatch:
     *
     * grievance_feedback.grievance_id = bigint
     * grievances.id = uuid
     *
     * Until that schema mismatch is fixed, attempting to delete
     * grievance_feedback using the UUID can fail.
     */
    const childTables = [
      "grievance_evidence",
      "grievance_updates",
      "grievance_appeals",
      "grievance_assignments",
      "notifications",
    ];

    for (const table of childTables) {
      const deleteResponse = await fetch(
        `${config.url}/rest/v1/${table}?grievance_id=eq.${encodeURIComponent(
          grievanceDbId,
        )}`,
        {
          method: "DELETE",
          headers: supabaseHeaders(config.key),
        },
      );

      if (!deleteResponse.ok) {
        const errorText =
          await deleteResponse.text();

        console.error(
          `Failed to delete ${table}:`,
          errorText,
        );

        return NextResponse.json(
          {
            error:
              "The grievance could not be completely deleted. Please try again.",
          },
          { status: 500 },
        );
      }
    }

    /*
     * 4. Delete the grievance itself.
     *
     * Ownership is checked AGAIN here.
     */
    const grievanceDelete = await fetch(
      `${config.url}/rest/v1/grievances?id=eq.${encodeURIComponent(
        grievanceDbId,
      )}&user_id=eq.${encodeURIComponent(user.id)}`,
      {
        method: "DELETE",
        headers: supabaseHeaders(config.key),
      },
    );

    if (!grievanceDelete.ok) {
      console.error(
        "Failed to delete grievance:",
        await grievanceDelete.text(),
      );

      return NextResponse.json(
        { error: "Failed to delete grievance." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      grievanceId: grievance.grievance_id,
    });
  } catch (error) {
    console.error(
      "DELETE /api/grievances error:",
      error,
    );

    return NextResponse.json(
      { error: "Failed to delete grievance." },
      { status: 500 },
    );
  }
}