import { errorMessage, httpError } from "@/lib/errors";
import { readStore } from "@/lib/store";
import type { BoardTask, Person, TaskSource } from "@/lib/types";
import { googleTasks } from "./google";
import type { TaskProvider } from "./provider";
import { todoistTasks } from "./todoist";

/**
 * The household's active task source (store.taskSource) and its poller.
 * Switching sources in Setup takes effect on the next sync: the old
 * provider's cache is dropped and the new one is read at once.
 */

const PROVIDERS: Record<TaskSource, TaskProvider> = { google: googleTasks, todoist: todoistTasks };

type TasksState = {
  source: TaskSource | null;
  run: Promise<void> | null;
  lastSync: number | null;
  error: string | null;
  pollerStarted: boolean;
};

const g = globalThis as unknown as { __fcTasks?: TasksState };
function state(): TasksState {
  return (g.__fcTasks ??= { source: null, run: null, lastSync: null, error: null, pollerStarted: false });
}

export function activeSource(): TaskSource {
  return readStore().taskSource === "todoist" ? "todoist" : "google";
}

export function activeProvider(): TaskProvider {
  return PROVIDERS[activeSource()];
}

/** The family member a task request is about. */
export function requirePerson(id: string | null): Person {
  const person = readStore().people.find((p) => p.id === id);
  if (!person) throw httpError("Unknown person", 400);
  return person;
}

export function syncTasks(): Promise<void> {
  const s = state();
  if (s.run) return s.run;
  s.run = (async () => {
    const source = activeSource();
    const provider = PROVIDERS[source];
    if (s.source !== source) {
      if (s.source) PROVIDERS[s.source].reset();
      s.source = source;
      s.lastSync = null;
      s.error = null;
    }
    if (!provider.ready()) {
      s.error = provider.notReadyMessage();
      return;
    }
    try {
      await provider.sync();
      s.lastSync = Date.now();
      s.error = null;
    } catch (err) {
      s.error = provider.describeError(err);
      console.error(`[tasks] ${source} sync failed:`, errorMessage(err));
    }
  })().finally(() => {
    s.run = null;
  });
  return s.run;
}

/** Called by /api/state so a freshly started server has tasks to show. */
export async function ensureTasksSynced() {
  const s = state();
  if (s.lastSync === null || s.source !== activeSource()) await syncTasks();
}

export function resetTasks() {
  for (const p of Object.values(PROVIDERS)) p.reset();
  const s = state();
  s.lastSync = null;
  s.error = null;
}

export function tasksSnapshot(people: Person[]): {
  tasks: Record<string, BoardTask[]>;
  tasksError: string | null;
} {
  const s = state();
  const stale = s.source !== activeSource();
  return {
    tasks: stale ? {} : activeProvider().columns(people),
    tasksError: stale ? null : s.error,
  };
}

/** Polls the active source; the interval follows the source, so it is rescheduled each time. */
export function startTasksPoller() {
  const s = state();
  if (s.pollerStarted) return;
  s.pollerStarted = true;
  const tick = () => {
    void syncTasks().finally(() => setTimeout(tick, activeProvider().pollMs));
  };
  tick();
}
