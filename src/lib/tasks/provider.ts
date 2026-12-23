import { DAY_MS } from "@/lib/dates";
import type { BoardTask, Person, TaskPatch } from "@/lib/types";

/** A task as cached by a provider, before it is placed in a person's column. */
export type CachedTask = Omit<BoardTask, "personId">;

type NewTask = { title: string; due: string | null };

/**
 * One place to-dos can come from. Each provider keeps its own in-memory
 * cache (refreshed by sync()) and patches it after its own writes.
 */
export interface TaskProvider {
  /** How often the poller calls sync(). */
  readonly pollMs: number;
  /** Configured enough to sync (connected, token set, project picked...). */
  ready(): boolean;
  /** Banner text while not ready, or null when another screen already explains it. */
  notReadyMessage(): string | null;
  sync(): Promise<void>;
  /** The cached tasks, grouped by person id, each column in display order. */
  columns(people: Person[]): Record<string, BoardTask[]>;
  create(person: Person, input: NewTask): Promise<BoardTask>;
  update(person: Person, id: string, patch: TaskPatch): Promise<BoardTask>;
  remove(person: Person, id: string): Promise<void>;
  /** Forget everything cached. */
  reset(): void;
  /** User-facing message for a sync failure. */
  describeError(err: unknown): string;
}

/** Completed tasks are kept this long so "done today" can still be shown. */
export const COMPLETED_KEEP_MS = 1.5 * DAY_MS;

export function byPosition(a: { position: number }, b: { position: number }) {
  return a.position - b.position;
}

export function withPerson(task: CachedTask, personId: string): BoardTask {
  return { ...task, personId };
}
