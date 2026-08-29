import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ID_PATTERN = /^CPG-\d{4}-\d{5}$/;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

function headers(key: string, contentType?: string) {
  return { apikey: key, Authorization: `Bearer ${key}`, ...(contentType ? { "Content-Type": contentType } : {}) };
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ID_PATTERN.test(id)) return NextResponse.json({ error: "Invalid grievance ID." }, { status: 400 });

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
    const supabaseConfig = config();
    if (!supabaseConfig) return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });

    const grievanceResponse = await fetch(`${supabaseConfig.url}/rest/v1/grievances?select=id&grievance_id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`, { headers: headers(supabaseConfig.key), cache: "no-store" });
    if (!grievanceResponse.ok) throw new Error("Failed to find grievance.");
    const grievance = (await grievanceResponse.json())[0] as { id: number } | undefined;
    if (!grievance) return NextResponse.json({ error: "Grievance not found." }, { status: 404 });

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Evidence file is required." }, { status: 400 });
    if (!ALLOWED_TYPES.has(file.type) || file.size <= 0 || file.size > MAX_FILE_SIZE) return NextResponse.json({ error: "File type or size is not allowed." }, { status: 400 });

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "evidence";
    const storagePath = `${user.id}/${grievance.id}/${randomUUID()}-${safeName}`;
    const uploadResponse = await fetch(`${supabaseConfig.url}/storage/v1/object/grievance-evidence/${encodeURIComponent(storagePath)}`, {
      method: "POST",
      headers: { ...headers(supabaseConfig.key, file.type), "x-upsert": "false" },
      body: await file.arrayBuffer(),
    });
    if (!uploadResponse.ok) {
      console.error("Evidence storage upload failed:", await uploadResponse.text());
      return NextResponse.json({ error: "Failed to store evidence." }, { status: 500 });
    }

    const metadataResponse = await fetch(`${supabaseConfig.url}/rest/v1/grievance_evidence`, {
      method: "POST",
      headers: { ...headers(supabaseConfig.key, "application/json"), Prefer: "return=representation" },
      body: JSON.stringify({ grievance_id: grievance.id, uploaded_by: user.id, storage_path: storagePath, file_name: safeName, content_type: file.type, file_size: file.size }),
    });
    if (!metadataResponse.ok) {
      console.error("Evidence metadata insert failed:", await metadataResponse.text());
      return NextResponse.json({ error: "Evidence was uploaded but could not be registered." }, { status: 500 });
    }

    return NextResponse.json({ evidence: (await metadataResponse.json())[0] }, { status: 201 });
  } catch (error) {
    console.error("POST evidence error:", error);
    return NextResponse.json({ error: "Failed to upload evidence." }, { status: 500 });
  }
}
