import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";
import { ensureInitialSync, snapshot } from "@/lib/sync";
import { activeSource, tasksSnapshot } from "@/lib/tasks";
import type { BoardState } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Everything the kiosk renders, in one payload. The client polls this. */
export async function GET() {
  await ensureInitialSync();
  const store = readStore();
  const snap = snapshot();
  const tasks = tasksSnapshot(store.people);
  const enabled = new Set(store.calendars.filter((c) => c.enabled).map((c) => c.id));
  const body: BoardState = {
    connected: Boolean(store.google),
    email: store.google?.email ?? null,
    authError: snap.authError,
    calendars: store.calendars.filter((c) => c.enabled),
    people: store.people,
    prefs: store.prefs,
    events: snap.events.filter((e) => enabled.has(e.calendarId)),
    taskSource: activeSource(),
    tasks: tasks.tasks,
    tasksError: tasks.tasksError,
    lastCalendarSync: snap.lastCalendarSync,
    lastTasksSync: tasks.lastTasksSync,
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
