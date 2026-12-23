import { NextResponse } from "next/server";
import { syncCalendars, syncTasks } from "@/lib/sync";

/** Manual "refresh now" from the header button. */
export async function POST() {
  await Promise.all([syncCalendars(), syncTasks()]);
  return NextResponse.json({ ok: true });
}
