import { NextResponse } from "next/server";
import { errorMessage } from "@/lib/errors";
import { calendarApi, GOOGLE_EXPIRED, googleConfigured, isAuthError } from "@/lib/google";
import { handle, jsonError, readJson } from "@/lib/http";
import { readStore, updateStore } from "@/lib/store";
import { syncAll } from "@/lib/sync";
import { createGoogleTaskList, googleTaskLists } from "@/lib/tasks/google";
import { todoistSetup } from "@/lib/tasks/todoist";
import {
  NEW_TASK_LIST,
  type CalendarConfig,
  type GoogleTaskList,
  type Person,
  type SetupData,
  type SetupForm,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Google's current calendars, each with the saved choices (saved wins for color/enabled). */
async function googleCalendars(saved: CalendarConfig[]): Promise<CalendarConfig[]> {
  const { data } = await calendarApi().calendarList.list({ maxResults: 250 });
  return (data.items ?? [])
    .filter((c) => c.id && !c.deleted)
    .map((c) => {
      const prev = saved.find((s) => s.id === c.id);
      return {
        id: c.id!,
        name: c.summaryOverride || c.summary || c.id!,
        color: prev?.color ?? c.backgroundColor ?? "#3B82F6",
        enabled: prev?.enabled ?? false,
        writable: c.accessRole === "owner" || c.accessRole === "writer",
      };
    });
}

export async function GET() {
  const store = readStore();
  // Without Google's list, show the saved calendars: the form sends back
  // whatever it was given, so an empty list here would erase the choices.
  let calendars = store.calendars;
  let taskLists: GoogleTaskList[] = [];
  let googleError: string | null = null;
  const todoistPromise = todoistSetup();
  if (store.google) {
    try {
      [calendars, taskLists] = await Promise.all([googleCalendars(store.calendars), googleTaskLists()]);
    } catch (err) {
      googleError = isAuthError(err) ? GOOGLE_EXPIRED : errorMessage(err);
    }
  }

  return NextResponse.json({
    configured: googleConfigured(),
    connected: Boolean(store.google),
    email: store.google?.email ?? null,
    googleError,
    taskLists,
    calendars,
    people: store.people,
    prefs: store.prefs,
    taskSource: store.taskSource,
    todoistProjectId: store.todoist.projectId,
    todoist: await todoistPromise,
  } satisfies SetupData);
}

export async function PUT(req: Request) {
  return handle(async () => {
    const body = await readJson<Partial<SetupForm>>(req);
    if (!Array.isArray(body.calendars) || !Array.isArray(body.people)) {
      return jsonError("Invalid settings", 400);
    }

    const { scheduled, on, off } = body.prefs?.screen ?? readStore().prefs.screen;
    if (!TIME.test(on) || !TIME.test(off)) return jsonError("Invalid screen times", 400);
    if (scheduled && on === off) return jsonError("The screen can't turn on and off at the same time", 400);

    const people: Person[] = [];
    for (const p of body.people) {
      const name = p.name?.trim();
      if (!name) return jsonError("Every person needs a name", 400);
      let taskListId = p.taskListId ?? "";
      if (taskListId === NEW_TASK_LIST) {
        // Only meaningful with Google connected; otherwise leave it unset.
        taskListId = readStore().google ? await createGoogleTaskList(name) : "";
      }
      people.push({ id: p.id, name, color: p.color, taskListId, todoistAssignee: p.todoistAssignee ?? "" });
    }

    const calendars = body.calendars
      .filter((c) => c.id)
      .map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
        enabled: Boolean(c.enabled),
        writable: Boolean(c.writable),
      }));

    updateStore((s) => {
      s.calendars = calendars;
      s.people = people;
      s.prefs = {
        onScreenKeyboard: body.prefs?.onScreenKeyboard !== false,
        theme: body.prefs?.theme === "light" ? "light" : "dark",
        screen: { scheduled: Boolean(scheduled), on, off },
      };
      if (body.taskSource === "google" || body.taskSource === "todoist") s.taskSource = body.taskSource;
      if (typeof body.todoistProjectId === "string") s.todoist.projectId = body.todoistProjectId;
    });
    await syncAll();
    return NextResponse.json({ ok: true });
  });
}
