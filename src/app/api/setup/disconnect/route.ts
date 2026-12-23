import { NextResponse } from "next/server";
import { getAuthClient } from "@/lib/google";
import { handle } from "@/lib/http";
import { updateStore } from "@/lib/store";
import { resetCache } from "@/lib/sync";

export async function POST() {
  return handle(async () => {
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
  });
}
