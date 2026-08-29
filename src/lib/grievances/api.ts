// Shared server-side helpers for citizen grievance API routes.
// Every write resolves the grievance against the authenticated user's ID via
// the service-role REST API first, so a client-supplied grievance ID can
// never touch another user's data.

export type SupabaseConfig = { url: string; key: string };

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

export function supabaseHeaders(key: string, json = false) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

// Returns the owned grievance's internal id + current status, or null when
// the grievance does not exist or belongs to a different user.
export async function findOwnedGrievance(
  config: SupabaseConfig,
  publicGrievanceId: string,
  userId: string,
): Promise<{ id: string; status: string } | null> {
  const response = await fetch(
    `${config.url}/rest/v1/grievances?select=id,status&grievance_id=eq.${encodeURIComponent(publicGrievanceId)}&user_id=eq.${encodeURIComponent(userId)}`,
    { headers: supabaseHeaders(config.key), cache: "no-store" },
  );

  if (!response.ok) {
    throw new Error("Failed to find grievance.");
  }

  const grievances = (await response.json()) as {
    id: string;
    status: string;
  }[];

  return grievances[0] ?? null;
}

// Best-effort timeline event; failures are logged but never fail the request.
export async function insertGrievanceUpdate(
  config: SupabaseConfig,
  internalGrievanceId: string,
  status: string,
  message: string,
): Promise<void> {
  const response = await fetch(
    `${config.url}/rest/v1/grievance_updates`,
    {
      method: "POST",
      headers: { ...supabaseHeaders(config.key, true), Prefer: "return=minimal" },
      body: JSON.stringify({
        grievance_id: internalGrievanceId,
        status,
        message,
      }),
    },
  );

  if (!response.ok) {
    console.error("Failed to create grievance update:", await response.text());
  }
}

// Best-effort in-app notification for the owning citizen.
export async function insertNotification(
  config: SupabaseConfig,
  userId: string,
  internalGrievanceId: string,
  type: string,
  message: string,
): Promise<void> {
  const response = await fetch(
    `${config.url}/rest/v1/notifications`,
    {
      method: "POST",
      headers: { ...supabaseHeaders(config.key, true), Prefer: "return=minimal" },
      body: JSON.stringify({
        user_id: userId,
        grievance_id: internalGrievanceId,
        type,
        message,
      }),
    },
  );

  if (!response.ok) {
    console.error("Failed to create notification:", await response.text());
  }
}
