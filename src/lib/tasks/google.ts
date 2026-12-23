import type { tasks_v1 } from "googleapis";
import { errorMessage, errorStatus, isAuthError, tasksApi } from "@/lib/google";
import { readStore } from "@/lib/store";
import type { BoardTask, Person } from "@/lib/types";
import { COMPLETED_KEEP_MS, withPerson, type CachedTask, type TaskPatch, type TaskProvider } from "./provider";

/**
 * Google Tasks: one task list per person (Person.taskListId). Lists are
 * small, so every poll re-reads each list in full.
 */

type GoogleTask = CachedTask & { sortKey: string };

const g = globalThis as unknown as { __fcGoogleTasks?: Map<string, GoogleTask[]> };
function cache(): Map<string, GoogleTask[]> {
  return (g.__fcGoogleTasks ??= new Map());
}

function mapTask(t: tasks_v1.Schema$Task): GoogleTask | null {
  if (!t.id || t.deleted) return null;
  return {
    id: t.id,
    title: t.title?.trim() || "(Untitled)",
    notes: t.notes ?? null,
    // Google stores due as midnight UTC on the chosen day; the date part is the day.
    due: t.due ? t.due.slice(0, 10) : null,
    dueTime: null,
    recurring: false,
    completed: t.status === "completed",
    completedAt: t.completed ?? null,
    position: 0,
    sortKey: t.position ?? "",
  };
}

/** Sort by Google's position string, then number the result. */
function ordered(list: GoogleTask[]) {
  list.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  list.forEach((t, i) => (t.position = i));
  return list;
}

function strip({ sortKey: _sortKey, ...task }: GoogleTask): CachedTask {
  void _sortKey;
  return task;
}

function put(listId: string, task: GoogleTask) {
  const list = (cache().get(listId) ?? []).filter((t) => t.id !== task.id);
  list.push(task);
  cache().set(listId, ordered(list));
}

async function fetchTaskList(listId: string): Promise<GoogleTask[]> {
  const api = tasksApi();
  const out: GoogleTask[] = [];
  const cutoff = Date.now() - COMPLETED_KEEP_MS;
  let pageToken: string | undefined;
  do {
    const { data } = await api.tasks.list({
      tasklist: listId,
      showCompleted: true,
      // Tasks completed in the Google apps become "hidden"; we still want them.
      showHidden: true,
      maxResults: 100,
      pageToken,
    });
    for (const item of data.items ?? []) {
      const task = mapTask(item);
      if (!task) continue;
      if (task.completed && task.completedAt && Date.parse(task.completedAt) < cutoff) continue;
      out.push(task);
    }
    pageToken = data.nextPageToken ?? undefined;
  } while (pageToken);
  return ordered(out);
}

function listOf(person: Person) {
  if (!person.taskListId) throw Object.assign(new Error("No task list set for this person"), { status: 400 });
  return person.taskListId;
}

function unexpected(): never {
  throw Object.assign(new Error("Google returned an unexpected task"), { status: 502 });
}

export const googleTasks: TaskProvider = {
  pollMs: 45 * 1000,

  ready: () => Boolean(readStore().google),

  // Not connected to Google: the Connect prompt already says so.
  notReadyMessage: () => null,

  async sync() {
    const listIds = [...new Set(readStore().people.map((p) => p.taskListId).filter(Boolean))];
    for (const id of cache().keys()) {
      if (!listIds.includes(id)) cache().delete(id);
    }
    let failure: unknown = null;
    for (const id of listIds) {
      try {
        cache().set(id, await fetchTaskList(id));
      } catch (err) {
        if (isAuthError(err)) throw err;
        failure = err;
        console.error(`[tasks] Google list ${id} failed:`, errorMessage(err));
      }
    }
    if (failure) throw failure;
  },

  columns(people) {
    const out: Record<string, BoardTask[]> = {};
    for (const p of people) {
      if (!p.taskListId) continue;
      out[p.id] = (cache().get(p.taskListId) ?? []).map((t) => withPerson(strip(t), p.id));
    }
    return out;
  },

  hasColumn: (person) => Boolean(person.taskListId),

  async create(person, input) {
    const listId = listOf(person);
    const { data } = await tasksApi().tasks.insert({
      tasklist: listId,
      requestBody: {
        title: input.title,
        notes: input.notes || undefined,
        due: input.due ? `${input.due}T00:00:00.000Z` : undefined,
      },
    });
    const task = mapTask(data) ?? unexpected();
    put(listId, task);
    return withPerson(strip(task), person.id);
  },

  async update(person, id, patch: TaskPatch) {
    const listId = listOf(person);
    const body: tasks_v1.Schema$Task = {};
    if (patch.title !== undefined) body.title = patch.title;
    if (patch.notes !== undefined) body.notes = patch.notes || null;
    if (patch.due !== undefined) body.due = patch.due ? `${patch.due}T00:00:00.000Z` : null;
    if (patch.completed !== undefined) {
      body.status = patch.completed ? "completed" : "needsAction";
      // Un-completing requires clearing the completion timestamp too.
      if (!patch.completed) body.completed = null;
    }
    const { data } = await tasksApi().tasks.patch({ tasklist: listId, task: id, requestBody: body });
    const task = mapTask(data) ?? unexpected();
    put(listId, task);
    return withPerson(strip(task), person.id);
  },

  async remove(person, id) {
    const listId = listOf(person);
    try {
      await tasksApi().tasks.delete({ tasklist: listId, task: id });
    } catch (err) {
      if (errorStatus(err) !== 404) throw err;
    }
    cache().set(listId, (cache().get(listId) ?? []).filter((t) => t.id !== id));
  },

  reset() {
    cache().clear();
  },

  describeError(err) {
    return isAuthError(err)
      ? "Google access expired or was revoked. Reconnect Google in Setup."
      : `Google Tasks: ${errorMessage(err)}`;
  },
};

/** Task lists for the Setup page. */
export async function googleTaskLists() {
  const { data } = await tasksApi().tasklists.list({ maxResults: 100 });
  return (data.items ?? [])
    .filter((l) => l.id)
    .map((l) => ({ id: l.id!, title: l.title ?? "Untitled list" }));
}

export async function createGoogleTaskList(title: string) {
  const { data } = await tasksApi().tasklists.insert({ requestBody: { title } });
  return data.id ?? "";
}
