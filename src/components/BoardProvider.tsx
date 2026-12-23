"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { BoardEvent, BoardState, BoardTask, EventInput } from "@/lib/types";
import { addDays, shortId, startOfDay } from "@/lib/dates";

const POLL_MS = 30 * 1000;

type Toast = { id: string; message: string; tone: "info" | "error"; action?: { label: string; run: () => void } };

type Board = {
  state: BoardState | null;
  loadError: string | null;
  refreshing: boolean;
  refresh: (force?: boolean) => Promise<void>;
  createEvent: (input: EventInput) => Promise<void>;
  updateEvent: (id: string, input: EventInput) => Promise<void>;
  deleteEvent: (ev: BoardEvent) => Promise<void>;
  addTask: (personId: string, title: string, due: string | null) => Promise<void>;
  updateTask: (task: BoardTask, patch: { title?: string; due?: string | null; notes?: string | null }) => Promise<void>;
  setTaskDone: (task: BoardTask, done: boolean) => Promise<void>;
  deleteTask: (task: BoardTask) => Promise<void>;
  toast: (message: string, opts?: { tone?: "info" | "error"; action?: Toast["action"] }) => void;
};

const BoardContext = createContext<Board | null>(null);

export function useBoard() {
  const ctx = useContext(BoardContext);
  if (!ctx) throw new Error("useBoard must be used inside BoardProvider");
  return ctx;
}

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export function BoardProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BoardState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  // While a write is in flight, ignore poll results so they can't undo the
  // optimistic change before Google has confirmed it.
  const pending = useRef(0);

  const toast = useCallback<Board["toast"]>((message, opts) => {
    const id = shortId();
    setToasts((t) => [...t, { id, message, tone: opts?.tone ?? "info", action: opts?.action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), opts?.action ? 6000 : 4000);
  }, []);

  const load = useCallback(async () => {
    try {
      const next = await api<BoardState>("/api/state");
      if (pending.current === 0) setState(next);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const refresh = useCallback(
    async (force = false) => {
      setRefreshing(true);
      try {
        if (force) await api("/api/sync", "POST");
        await load();
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err), { tone: "error" });
      } finally {
        setRefreshing(false);
      }
    },
    [load, toast]
  );

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), POLL_MS);
    // Reload just after midnight so "today" rolls over everywhere.
    const now = new Date();
    const msToMidnight = addDays(startOfDay(now), 1).getTime() - now.getTime() + 5000;
    const r = setTimeout(() => window.location.reload(), msToMidnight);
    return () => {
      clearInterval(t);
      clearTimeout(r);
    };
  }, [load]);

  /** Optimistic write: apply locally, call the API, roll back via reload on failure. */
  const write = useCallback(
    async <T,>(optimistic: ((s: BoardState) => BoardState) | null, call: () => Promise<T>, onOk?: (result: T) => void) => {
      pending.current += 1;
      if (optimistic) setState((s) => (s ? optimistic(s) : s));
      try {
        const result = await call();
        onOk?.(result);
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err), { tone: "error" });
        pending.current -= 1;
        await load();
        throw err;
      }
      pending.current -= 1;
    },
    [load, toast]
  );

  const setTasks = (s: BoardState, personId: string, fn: (list: BoardTask[]) => BoardTask[]): BoardState => ({
    ...s,
    tasks: { ...s.tasks, [personId]: fn(s.tasks[personId] ?? []) },
  });

  const board: Board = {
    state,
    loadError,
    refreshing,
    refresh,
    toast,

    createEvent: (input) =>
      write(null, () => api<BoardEvent>("/api/events", "POST", input), (ev) =>
        setState((s) => (s ? { ...s, events: [...s.events, ev] } : s))
      ),

    updateEvent: (id, input) =>
      write(null, () => api<BoardEvent>(`/api/events/${encodeURIComponent(id)}`, "PATCH", input), (ev) =>
        setState((s) => (s ? { ...s, events: s.events.map((e) => (e.id === id ? ev : e)) } : s))
      ),

    deleteEvent: (ev) =>
      write(
        (s) => ({ ...s, events: s.events.filter((e) => e.id !== ev.id) }),
        () =>
          api(
            `/api/events/${encodeURIComponent(ev.id)}?calendarId=${encodeURIComponent(ev.calendarId)}`,
            "DELETE"
          )
      ),

    addTask: async (personId, title, due) => {
      const tempId = `temp-${shortId()}`;
      const temp: BoardTask = {
        id: tempId,
        personId,
        title,
        notes: null,
        due,
        dueTime: null,
        recurring: false,
        completed: false,
        completedAt: null,
        position: -1,
      };
      await write(
        (s) => setTasks(s, personId, (l) => [temp, ...l]),
        () => api<BoardTask>("/api/tasks", "POST", { personId, title, due }),
        (task) => setState((s) => (s ? setTasks(s, personId, (l) => l.map((t) => (t.id === tempId ? task : t))) : s))
      );
    },

    updateTask: (task, patch) =>
      write(
        (s) => setTasks(s, task.personId, (l) => l.map((t) => (t.id === task.id ? { ...t, ...patch } : t))),
        () => api<BoardTask>(`/api/tasks/${encodeURIComponent(task.id)}`, "PATCH", { personId: task.personId, ...patch }),
        (saved) => setState((s) => (s ? setTasks(s, task.personId, (l) => l.map((t) => (t.id === task.id ? saved : t))) : s))
      ),

    setTaskDone: (task, done) =>
      write(
        (s) =>
          setTasks(s, task.personId, (l) =>
            l.map((t) =>
              t.id === task.id ? { ...t, completed: done, completedAt: done ? new Date().toISOString() : null } : t
            )
          ),
        () =>
          api<BoardTask>(`/api/tasks/${encodeURIComponent(task.id)}`, "PATCH", {
            personId: task.personId,
            completed: done,
          }),
        (saved) => setState((s) => (s ? setTasks(s, task.personId, (l) => l.map((t) => (t.id === task.id ? saved : t))) : s))
      ),

    deleteTask: (task) =>
      write(
        (s) => setTasks(s, task.personId, (l) => l.filter((t) => t.id !== task.id)),
        () =>
          api(`/api/tasks/${encodeURIComponent(task.id)}?personId=${encodeURIComponent(task.personId)}`, "DELETE")
      ),
  };

  return (
    <BoardContext.Provider value={board}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-8 z-[60] flex flex-col items-center gap-3">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-6 rounded-2xl px-8 py-5 text-kiosk-lg shadow-2xl ${
              t.tone === "error" ? "bg-red-700 text-white" : "bg-highlight text-highlight-fg"
            }`}
          >
            <span>{t.message}</span>
            {t.action && (
              <button
                className="min-h-16 rounded-xl px-6 font-semibold underline underline-offset-4"
                onClick={() => {
                  t.action!.run();
                  setToasts((all) => all.filter((x) => x.id !== t.id));
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </BoardContext.Provider>
  );
}
