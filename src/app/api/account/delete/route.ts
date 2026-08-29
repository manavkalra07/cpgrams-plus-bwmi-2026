import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/grievances/api";

// Account deletion is a destructive, irreversible operation, so it must be
// authorised server-side. GoTrue only validates the reauthentication nonce
// when a password is being changed (user.go: `if params.Password != nil`),
// and its /verify endpoint has no "reauthentication" type - so an OTP gate
// would be theatre. The real server-side identity check available to us is
// GoTrue's own password grant (the same model as its
// UpdatePasswordRequireCurrentPassword option): only the account owner can
// produce a valid email + current-password pair.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    currentPassword?: unknown;
  } | null;

  const currentPassword = body?.currentPassword;
  if (typeof currentPassword !== "string" || currentPassword.length === 0) {
    return NextResponse.json(
      { error: "Please enter your current password to confirm." },
      { status: 400 },
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey || !user.email) {
    return NextResponse.json(
      { error: "Account deletion is not available right now." },
      { status: 500 },
    );
  }

  // Verify the current password directly against GoTrue. A wrong password
  // returns 400 from the token endpoint and we surface a friendly 401.
  let passwordOk = false;
  try {
    const grantResponse = await fetch(
      `${url}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          apikey: publishableKey,
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify({
          email: user.email,
          password: currentPassword,
        }),
      },
    );
    passwordOk = grantResponse.ok;
  } catch {
    return NextResponse.json(
      { error: "We couldn't reach the server. Check your connection and try again." },
      { status: 502 },
    );
  }

  if (!passwordOk) {
    return NextResponse.json(
      { error: "That password is incorrect. Please try again." },
      { status: 401 },
    );
  }

  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Account deletion is not available right now." },
      { status: 500 },
    );
  }

  // Delete everything in FK-safe order. Any failure aborts BEFORE the auth
  // user is removed, so the account stays intact and retryable - never a
  // half-deleted account.
  try {
    const ownedResponse = await fetch(
      `${config.url}/rest/v1/grievances?select=id&user_id=eq.${encodeURIComponent(user.id)}`,
      { headers: supabaseHeaders(config.key), cache: "no-store" },
    );
    if (!ownedResponse.ok) throw new Error(await ownedResponse.text());

    const owned = (await ownedResponse.json()) as { id: string }[];
    const grievanceIds = owned.map((row) => row.id);
    const inFilter =
      grievanceIds.length > 0
        ? `grievance_id=in.(${grievanceIds.join(",")})`
        : null;

    // Child tables first (evidence has a restrict-style FK to grievances).
    const childDeletes: { table: string; filter: string }[] = [];
    if (inFilter) {
      for (const table of [
        "grievance_evidence",
        "grievance_updates",
        "grievance_feedback",
        "grievance_appeals",
        "grievance_assignments",
        "notifications",
      ]) {
        childDeletes.push({ table, filter: inFilter });
      }
    }
    // Notifications can also reference the user directly with a null grievance.
    childDeletes.push({
      table: "notifications",
      filter: `user_id=eq.${encodeURIComponent(user.id)}`,
    });

    for (const { table, filter } of childDeletes) {
      const deleteResponse = await fetch(
        `${config.url}/rest/v1/${table}?${filter}`,
        { method: "DELETE", headers: supabaseHeaders(config.key) },
      );
      if (!deleteResponse.ok) {
        throw new Error(`${table}: ${await deleteResponse.text()}`);
      }
    }

    const grievanceDelete = await fetch(
      `${config.url}/rest/v1/grievances?user_id=eq.${encodeURIComponent(user.id)}`,
      { method: "DELETE", headers: supabaseHeaders(config.key) },
    );
    if (!grievanceDelete.ok) {
      throw new Error(`grievances: ${await grievanceDelete.text()}`);
    }

    // Storage objects live under the "{userId}/" folder in the evidence bucket.
    const listResponse = await fetch(
      `${config.url}/storage/v1/object/list/grievance-evidence`,
      {
        method: "POST",
        headers: supabaseHeaders(config.key, true),
        cache: "no-store",
        body: JSON.stringify({ prefix: `${user.id}/`, limit: 1000 }),
      },
    );
    if (listResponse.ok) {
      const objects = (await listResponse.json()) as { name: string }[];
      if (objects.length > 0) {
        await fetch(`${config.url}/storage/v1/object/delete/grievance-evidence`, {
          method: "POST",
          headers: supabaseHeaders(config.key, true),
          body: JSON.stringify({
            prefixes: objects.map((object) => `${user.id}/${object.name}`),
          }),
        });
      }
    } else {
      console.error("Failed to list evidence files:", await listResponse.text());
    }
  } catch (error) {
    console.error("Account data deletion failed:", error);
    return NextResponse.json(
      {
        error:
          "We couldn't remove your data completely. Your account is untouched - please try again or contact support.",
      },
      { status: 500 },
    );
  }

  // Finally remove the auth user (profiles follow via their FK) with the
  // service-role admin API.
  const adminResponse = await fetch(
    `${config.url}/auth/v1/admin/users/${encodeURIComponent(user.id)}`,
    { method: "DELETE", headers: supabaseHeaders(config.key), cache: "no-store" },
  );

  if (!adminResponse.ok) {
    console.error("Auth user deletion failed:", await adminResponse.text());
    return NextResponse.json(
      {
        error:
          "Your grievance data was removed, but the account itself couldn't be deleted. Please contact support.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ success: true });
}
