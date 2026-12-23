import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  DEFAULT_PREFS,
  type CalendarConfig,
  type Person,
  type Prefs,
  type TaskSource,
} from "@/lib/types";

/**
 * The app's only persistent state: one JSON file on the Docker volume.
 * Events and tasks are NOT stored here -- Google/Todoist are the source of truth and
 * they live in the in-memory cache (sync.ts).
 */
export type StoreData = {
  google: { refreshToken: string; email: string | null } | null;
  calendars: CalendarConfig[];
  people: Person[];
  prefs: Prefs;
  taskSource: TaskSource;
  /** Todoist personal API token (entered in Setup only) and the shared project. */
  todoist: { token: string | null; projectId: string };
  admin: { pinHash: string | null; secret: string };
};

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "store.json");

// Route handlers and instrumentation.ts are bundled separately by Next, so
// module-level variables are not shared between them. globalThis is.
const g = globalThis as unknown as { __fcStore?: StoreData };

function defaults(): StoreData {
  return {
    google: null,
    calendars: [],
    people: [],
    prefs: { ...DEFAULT_PREFS },
    taskSource: "google",
    todoist: { token: null, projectId: "" },
    admin: { pinHash: null, secret: crypto.randomBytes(32).toString("hex") },
  };
}

function writeFile(data: StoreData) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, FILE); // atomic: never leaves a half-written file
}

export function readStore(): StoreData {
  if (g.__fcStore) return g.__fcStore;
  let data: StoreData;
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, "utf8")) as Partial<StoreData>;
    const base = defaults();
    data = {
      ...base,
      ...parsed,
      prefs: { ...base.prefs, ...parsed.prefs },
      todoist: { ...base.todoist, ...parsed.todoist },
      // Files written before Todoist support have no todoistAssignee.
      people: (parsed.people ?? []).map((p) => ({ ...p, taskListId: p.taskListId ?? "", todoistAssignee: p.todoistAssignee ?? "" })),
      admin: { ...base.admin, ...parsed.admin },
    };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("[store] could not read store.json, starting fresh:", err);
    }
    data = defaults();
    writeFile(data); // persist the generated admin secret right away
  }
  g.__fcStore = data;
  return data;
}

export function updateStore(mutate: (draft: StoreData) => void): StoreData {
  const draft = structuredClone(readStore());
  mutate(draft);
  writeFile(draft);
  g.__fcStore = draft;
  return draft;
}
