import crypto from "node:crypto";
import { dayKey } from "@/lib/dates";
import { readStore } from "@/lib/store";
import { TODOIST_UNASSIGNED, type BoardTask, type Person } from "@/lib/types";
import {
  byPosition,
  COMPLETED_KEEP_MS,
  withPerson,
  type CachedTask,
  type TaskPatch,
  type TaskProvider,
} from "./provider";

/**
 * Todoist (API v1): one shared project for the household. A person's column
 * holds the tasks assigned to them (responsible_uid); the person mapped to
 * TODOIST_UNASSIGNED collects unassigned tasks and tasks assigned to anyone
 * not on the board. Reads use REST; writes that need responsible_uid or a
 * cleared due date use Sync commands, which accept both.
 */

const BASE = "https://api.todoist.com/api/v1";

export class TodoistError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
  }
}

export function todoistToken(): string | null {
  return readStore().todoist.token || null;
}

type CallInit = { method?: string; json?: unknown; form?: URLSearchParams; token?: string };

async function call<T>(path: string, init: CallInit = {}): Promise<T> {
  const token = init.token ?? todoistToken();
  if (!token) throw new TodoistError("Todoist is not connected. Add the API token in Setup.", 409);
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  let body: string | undefined;
  if (init.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.json);
  } else if (init.form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = init.form.toString();
  }
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: init.method ?? (body ? "POST" : "GET"),
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    throw new TodoistError(`Can't reach Todoist: ${err instanceof Error ? err.message : String(err)}`, 503);
  }
  const text = await res.text();
  if (!res.ok) {
    let detail = text.slice(0, 200);
    try {
      detail = (JSON.parse(text) as { error?: string }).error ?? detail;
    } catch {
      // not JSON
    }
    throw new TodoistError(`Todoist ${res.status}: ${detail || res.statusText}`, res.status);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Follows next_cursor through a paginated list endpoint. */
async function all<T>(path: string, key: "results" | "items" = "results", token?: string): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | null = null;
  do {
    const sep = path.includes("?") ? "&" : "?";
    const page: Record<string, unknown> = await call(
      `${path}${sep}limit=200${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      { token }
    );
    out.push(...((page[key] as T[] | undefined) ?? []));
    cursor = (page.next_cursor as string | null | undefined) ?? null;
  } while (cursor);
  return out;
}

/** Runs one Sync API command; returns the temp-id mapping. */
async function command(type: string, args: Record<string, unknown>, tempId?: string) {
  const uuid = crypto.randomUUID();
  const form = new URLSearchParams({
    commands: JSON.stringify([{ type, uuid, args, ...(tempId ? { temp_id: tempId } : {}) }]),
  });
  const data = await call<{ sync_status?: Record<string, unknown>; temp_id_mapping?: Record<string, string> }>(
    "/sync",
    { form }
  );
  const status = data.sync_status?.[uuid];
  if (status !== "ok") {
    const e = (status ?? {}) as { error?: string; http_code?: number };
    throw new TodoistError(`Todoist: ${e.error ?? "the change was not accepted"}`, e.http_code ?? 502);
  }
  return data.temp_id_mapping ?? {};
}

// ---------------------------------------------------------------------------
// Mapping
// ---------------------------------------------------------------------------

type TodoistDue = { date?: string; timezone?: string | null; is_recurring?: boolean } | null;

type TodoistItem = {
  id: string;
  content?: string;
  description?: string;
  project_id?: string;
  parent_id?: string | null;
  child_order?: number;
  responsible_uid?: string | null;
  checked?: boolean;
  is_deleted?: boolean;
  completed_at?: string | null;
  due?: TodoistDue;
};

type TodoTask = CachedTask & { assignee: string | null };

const pad = (n: number) => String(n).padStart(2, "0");

/** Todoist due dates: "YYYY-MM-DD", floating "YYYY-MM-DDTHH:MM:SS", or UTC "...Z". */
function mapDue(due: TodoistDue | undefined): { due: string | null; dueTime: string | null } {
  const date = due?.date;
  if (!date) return { due: null, dueTime: null };
  if (date.length <= 10) return { due: date, dueTime: null };
  if (/Z$|[+-]\d\d:\d\d$/.test(date)) {
    const d = new Date(date); // a fixed instant: show it in the kiosk's zone
    return { due: dayKey(d), dueTime: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
  }
  return { due: date.slice(0, 10), dueTime: date.slice(11, 16) };
}

function mapItem(item: TodoistItem, completed?: boolean): TodoTask | null {
  if (!item.id || item.is_deleted || item.parent_id) return null; // subtasks are skipped
  return {
    id: item.id,
    title: item.content?.trim() || "(Untitled)",
    notes: item.description?.trim() || null,
    ...mapDue(item.due),
    recurring: Boolean(item.due?.is_recurring),
    completed: completed ?? Boolean(item.checked),
    completedAt: item.completed_at ?? null,
    position: item.child_order ?? 0,
    assignee: item.responsible_uid || null,
  };
}

// ---------------------------------------------------------------------------
// Cache
// ---------------------------------------------------------------------------

const g = globalThis as unknown as { __fcTodoist?: Map<string, TodoTask> };
function cache(): Map<string, TodoTask> {
  return (g.__fcTodoist ??= new Map());
}

function strip({ assignee: _assignee, ...task }: TodoTask): CachedTask {
  void _assignee;
  return task;
}

function projectId() {
  const id = readStore().todoist.projectId;
  if (!id) throw new TodoistError("Pick a Todoist project in Setup.", 409);
  return id;
}

function assigneeOf(person: Person) {
  if (!person.todoistAssignee) {
    throw new TodoistError(`${person.name} has no Todoist member set. Pick one in Setup.`, 400);
  }
  return person.todoistAssignee === TODOIST_UNASSIGNED ? null : person.todoistAssignee;
}

/** Re-read one task after a write and cache it; falls back to `fallback` if Todoist won't return it. */
async function refetch(id: string, fallback?: TodoTask): Promise<TodoTask> {
  let task: TodoTask | null = null;
  try {
    task = mapItem(await call<TodoistItem>(`/tasks/${encodeURIComponent(id)}`));
  } catch (err) {
    if (!(err instanceof TodoistError && err.status === 404) || !fallback) throw err;
  }
  task ??= fallback!;
  cache().set(task.id, task);
  return task;
}

export const todoistTasks: TaskProvider = {
  pollMs: 20 * 1000,

  ready: () => Boolean(todoistToken() && readStore().todoist.projectId),

  notReadyMessage: () =>
    !todoistToken()
      ? "Todoist isn't connected. Add the API token in Setup."
      : !readStore().todoist.projectId
        ? "Pick a Todoist project in Setup."
        : null,

  async sync() {
    const project = encodeURIComponent(projectId());
    const now = Date.now();
    const since = new Date(now - COMPLETED_KEEP_MS).toISOString();
    const until = new Date(now + 60_000).toISOString();
    const [active, done] = await Promise.all([
      all<TodoistItem>(`/tasks?project_id=${project}`),
      all<TodoistItem>(
        `/tasks/completed/by_completion_date?project_id=${project}&since=${encodeURIComponent(since)}&until=${encodeURIComponent(until)}`,
        "items"
      ),
    ]);
    const next = new Map<string, TodoTask>();
    for (const item of done) {
      const t = mapItem(item, true);
      if (t) next.set(t.id, t);
    }
    for (const item of active) {
      const t = mapItem(item);
      if (t) next.set(t.id, t);
    }
    g.__fcTodoist = next;
  },

  columns(people) {
    const out: Record<string, BoardTask[]> = {};
    const mapped = new Set(
      people.map((p) => p.todoistAssignee).filter((a) => a && a !== TODOIST_UNASSIGNED)
    );
    for (const p of people) if (p.todoistAssignee) out[p.id] = [];
    for (const task of cache().values()) {
      const owners = people.filter((p) =>
        p.todoistAssignee === TODOIST_UNASSIGNED
          ? !task.assignee || !mapped.has(task.assignee)
          : Boolean(p.todoistAssignee) && p.todoistAssignee === task.assignee
      );
      for (const p of owners) out[p.id].push(withPerson(strip(task), p.id));
    }
    for (const list of Object.values(out)) list.sort(byPosition);
    return out;
  },

  hasColumn: (person) => Boolean(person.todoistAssignee),

  async create(person, input) {
    const assignee = assigneeOf(person);
    const tempId = crypto.randomUUID();
    const mapping = await command(
      "item_add",
      {
        content: input.title,
        project_id: projectId(),
        ...(input.notes ? { description: input.notes } : {}),
        ...(input.due ? { due: { date: input.due } } : {}),
        ...(assignee ? { responsible_uid: assignee } : {}),
      },
      tempId
    );
    const id = mapping[tempId];
    if (!id) throw new TodoistError("Todoist did not return the new task", 502);
    const task = await refetch(id);
    return withPerson(strip(task), person.id);
  },

  async update(person, id, patch: TaskPatch) {
    const args: Record<string, unknown> = { id };
    if (patch.title !== undefined) args.content = patch.title;
    if (patch.notes !== undefined) args.description = patch.notes ?? "";
    if (patch.due !== undefined) args.due = patch.due ? { date: patch.due } : null;
    if (Object.keys(args).length > 1) await command("item_update", args);
    if (patch.completed !== undefined) {
      await call(`/tasks/${encodeURIComponent(id)}/${patch.completed ? "close" : "reopen"}`, { method: "POST" });
    }
    const cached = cache().get(id);
    const fallback: TodoTask | undefined = cached && {
      ...cached,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.completed !== undefined
        ? { completed: patch.completed, completedAt: patch.completed ? new Date().toISOString() : null }
        : {}),
    };
    const task = await refetch(id, fallback);
    return withPerson(strip(task), person.id);
  },

  async remove(_person, id) {
    try {
      await call(`/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch (err) {
      if (!(err instanceof TodoistError && err.status === 404)) throw err;
    }
    cache().delete(id);
  },

  reset() {
    cache().clear();
  },

  describeError(err) {
    if (err instanceof TodoistError) {
      if (err.status === 401 || err.status === 403) {
        return "Todoist rejected the API token. Update it in Setup.";
      }
      if (err.status === 404) return "The Todoist project was not found. Pick it again in Setup.";
      return err.message;
    }
    return `Todoist: ${err instanceof Error ? err.message : String(err)}`;
  },
};

// ---------------------------------------------------------------------------
// Setup helpers
// ---------------------------------------------------------------------------

export type TodoistMember = { id: string; name: string };
export type TodoistProjectOption = { id: string; name: string; shared: boolean; members: TodoistMember[] };
export type TodoistSetup = {
  /** A token has been saved in Setup. */
  connected: boolean;
  user: string | null;
  projects: TodoistProjectOption[];
  error: string | null;
};

type TodoistUser = { id: string; full_name?: string; email?: string };
type TodoistProject = {
  id: string;
  name: string;
  shared?: boolean;
  is_archived?: boolean;
  is_deleted?: boolean;
  inbox_project?: boolean;
};

/** Checks a token by fetching its user; returns a display name. */
export async function verifyTodoistToken(token: string) {
  const user = await call<TodoistUser>("/user", { token });
  return user.full_name || user.email || "Todoist user";
}

export async function todoistSetup(): Promise<TodoistSetup> {
  const base: TodoistSetup = { connected: Boolean(todoistToken()), user: null, projects: [], error: null };
  if (!base.connected) return base;
  try {
    const [user, projects] = await Promise.all([
      call<TodoistUser>("/user"),
      all<TodoistProject>("/projects"),
    ]);
    const me: TodoistMember = { id: user.id, name: user.full_name || user.email || "Me" };
    const live = projects.filter((p) => !p.is_archived && !p.is_deleted);
    const options = await Promise.all(
      live.map(async (p): Promise<TodoistProjectOption> => {
        // Todoist doesn't reliably send `shared`, so ask every project for its
        // members; more than one active member means tasks can be assigned.
        let members = [me];
        if (!p.inbox_project) {
          const people = await all<{ id: string; name?: string; email?: string }>(
            `/projects/${encodeURIComponent(p.id)}/collaborators`
          ).catch(() => []);
          if (people.length) members = people.map((c) => ({ id: c.id, name: c.name || c.email || c.id }));
        }
        const shared = Boolean(p.shared) || members.length > 1;
        return { id: p.id, name: p.inbox_project ? "Inbox" : p.name, shared, members };
      })
    );
    // Shared projects first: they are the point of using Todoist here.
    options.sort((a, b) => Number(b.shared) - Number(a.shared));
    return { ...base, user: me.name, projects: options };
  } catch (err) {
    return { ...base, error: todoistTasks.describeError(err) };
  }
}
