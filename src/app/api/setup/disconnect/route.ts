import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { getAuthClient } from "@/lib/google";
import { jsonError } from "@/lib/http";
import { updateStore } from "@/lib/store";
import { resetCache } from "@/lib/sync";

export async function POST() {
  if (!(await isAdmin())) return jsonError("Enter the admin PIN first", 403);
  const client = getAuthClient();
  try {
    const token = client?.credentials.refresh_token;
    if (client && token) await client.revokeToken(token);
  } catch {
    // Revoking is best-effort; forgetting the token locally is what matters.
  }
  updateStore((s) => {
    s.google = null;
  });
  resetCache();
  return NextResponse.json({ ok: true });
}
