import { NextResponse } from "next/server";
import { syncAll } from "@/lib/sync";

/** Manual "refresh now" from the header button. */
export async function POST() {
  await syncAll();
  return NextResponse.json({ ok: true });
}
