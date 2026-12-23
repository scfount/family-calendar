import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { calendarApi, googleConfigured, isAuthError, errorMessage } from "@/lib/google";
import { handle, jsonError, readJson } from "@/lib/http";
import { readStore, updateStore } from "@/lib/store";
import { syncCalendars, syncTasks } from "@/lib/sync";
import { createGoogleTaskList, googleTaskLists } from "@/lib/tasks/google";
import { todoistSetup, type TodoistSetup } from "@/lib/tasks/todoist";
import type { CalendarConfig, Person, Prefs, TaskSource } from "@/lib/types";

export const dynamic = "force-dynamic";

export type GoogleCalendarOption = {
  id: string;
  name: string;
  color: string;
  primary: boolean;
  writable: boolean;
};

export type SetupData = {
  locked: false;
  hasPin: boolean;
  configured: boolean;
  connected: boolean;
  email: string | null;
  googleError: string | null;
  googleCalendars: GoogleCalendarOption[];
  taskLists: { id: string; title: string }[];
  calendars: CalendarConfig[];
  people: Person[];
  prefs: Prefs;
  taskSource: TaskSource;
  todoistProjectId: string;
  todoist: TodoistSetup;
};

export async function GET() {
  const store = readStore();
  const base = {
    hasPin: Boolean(store.admin.pinHash),
    configured: googleConfigured(),
    connected: Boolean(store.google),
    email: store.google?.email ?? null,
  };
  if (!(await isAdmin())) {
    return NextResponse.json({ ...base, locked: true });
  }

  let googleCalendars: GoogleCalendarOption[] = [];
  let taskLists: { id: string; title: string }[] = [];
  let googleError: string | null = null;
  const todoistPromise = todoistSetup();
  if (store.google) {
    try {
      const [cals, lists] = await Promise.all([
        calendarApi().calendarList.list({ maxResults: 250 }),
        googleTaskLists(),
      ]);
      googleCalendars = (cals.data.items ?? [])
        .filter((c) => c.id && !c.deleted)
        .map((c) => ({
          id: c.id!,
          name: c.summaryOverride || c.summary || c.id!,
          color: c.backgroundColor ?? "#3B82F6",
          primary: Boolean(c.primary),
          writable: c.accessRole === "owner" || c.accessRole === "writer",
        }));
      taskLists = lists;
    } catch (err) {
      googleError = isAuthError(err)
        ? "Google access expired or was revoked. Connect Google again."
        : errorMessage(err);
    }
  }

  const body: SetupData = {
    ...base,
    locked: false,
    googleError,
    googleCalendars,
    taskLists,
    calendars: store.calendars,
    people: store.people,
    prefs: store.prefs,
    taskSource: store.taskSource,
    todoistProjectId: store.todoist.projectId,
    todoist: await todoistPromise,
  };
  return NextResponse.json(body);
}

type PutBody = {
  calendars: CalendarConfig[];
  /** taskListId "__new__" asks the server to create a list named after the person. */
  people: Person[];
  prefs: Prefs;
  taskSource?: TaskSource;
  todoistProjectId?: string;
};

export async function PUT(req: Request) {
  return handle(async () => {
    if (!(await isAdmin())) return jsonError("Enter the admin PIN first", 403);
    const body = await readJson<PutBody>(req);
    if (!Array.isArray(body.calendars) || !Array.isArray(body.people)) {
      return jsonError("Invalid settings", 400);
    }

    const people: Person[] = [];
    for (const p of body.people) {
      const name = p.name?.trim();
      if (!name) return jsonError("Every person needs a name", 400);
      let taskListId = p.taskListId ?? "";
      if (taskListId === "__new__") {
        // Only meaningful with Google connected; otherwise leave it unset.
        taskListId = readStore().google ? await createGoogleTaskList(name) : "";
      }
      people.push({ id: p.id, name, color: p.color, taskListId, todoistAssignee: p.todoistAssignee ?? "" });
    }

    const calendars: CalendarConfig[] = body.calendars
      .filter((c) => c.id)
      .map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
        enabled: Boolean(c.enabled),
        writable: Boolean(c.writable),
      }));

    const prefs: Prefs = {
      onScreenKeyboard: body.prefs?.onScreenKeyboard !== false,
      theme: body.prefs?.theme === "light" ? "light" : "dark",
    };

    updateStore((s) => {
      s.calendars = calendars;
      s.people = people;
      s.prefs = prefs;
      if (body.taskSource === "google" || body.taskSource === "todoist") s.taskSource = body.taskSource;
      if (typeof body.todoistProjectId === "string") s.todoist.projectId = body.todoistProjectId;
    });
    await Promise.all([syncCalendars(), syncTasks()]);
    return NextResponse.json({ ok: true });
  });
}
