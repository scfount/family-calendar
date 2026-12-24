// Shared shapes used by both the server (API routes, sync) and the client.

export type CalendarConfig = {
  /** Google calendar id. */
  id: string;
  name: string;
  color: string;
  enabled: boolean;
  /** True when the household account can create/edit events on it. */
  writable: boolean;
};

/** Where the board's to-dos come from; one choice for the whole household. */
export type TaskSource = "google" | "todoist";

/** Person.todoistAssignee value for the column that collects unassigned tasks. */
export const TODOIST_UNASSIGNED = "unassigned";

export type Person = {
  id: string;
  name: string;
  color: string;
  /** Google Tasks list that holds this person's to-dos (Google mode). */
  taskListId: string;
  /**
   * Todoist collaborator id whose assigned tasks fill this person's column,
   * TODOIST_UNASSIGNED for the "anyone" column, or "" for none (Todoist mode).
   */
  todoistAssignee: string;
};

export type Prefs = {
  /** Show the built-in on-screen keyboard when a text field is tapped. */
  onScreenKeyboard: boolean;
  theme: Theme;
  screen: ScreenSchedule;
};

/** When the Pi turns its display on and off; pi/screen.sh reads it from store.json. */
export type ScreenSchedule = {
  /** False: always on. */
  scheduled: boolean;
  /** "HH:MM" on the Pi's clock. */
  on: string;
  off: string;
};

export type Theme = "dark" | "light";

export type BoardEvent = {
  id: string;
  calendarId: string;
  title: string;
  location: string | null;
  description: string | null;
  allDay: boolean;
  /** Timed: RFC 3339 instant. All-day: "YYYY-MM-DD". */
  start: string;
  /** Timed: RFC 3339 instant. All-day: "YYYY-MM-DD", exclusive. */
  end: string;
  /** Set when this is one occurrence of a repeating event. */
  recurringEventId: string | null;
};

export type BoardTask = {
  id: string;
  /** The board column (person) this task is shown under. */
  personId: string;
  title: string;
  notes: string | null;
  /** "YYYY-MM-DD". */
  due: string | null;
  /** "HH:MM" local time, when the task has one (Todoist only). */
  dueTime: string | null;
  /** Completing it rolls it forward to the next date (Todoist only). */
  recurring: boolean;
  completed: boolean;
  completedAt: string | null;
  /** Sort key within the column. */
  position: number;
};

/** Changes to a task; only the fields present are written. */
export type TaskPatch = {
  title?: string;
  notes?: string | null;
  due?: string | null;
  completed?: boolean;
};

export type BoardState = {
  connected: boolean;
  authError: string | null;
  calendars: CalendarConfig[];
  people: Person[];
  prefs: Prefs;
  events: BoardEvent[];
  taskSource: TaskSource;
  /** Keyed by person id. */
  tasks: Record<string, BoardTask[]>;
  /** Problem reaching the task source, shown as a banner. */
  tasksError: string | null;
};

export type EventInput = {
  calendarId: string;
  title: string;
  location?: string;
  description?: string;
  allDay: boolean;
  start: string;
  end: string;
  /** IANA zone of the kiosk, sent so Google stores it with timed events. */
  timeZone?: string;
};

// ---------------------------------------------------------------------------
// Setup page
// ---------------------------------------------------------------------------

/** Person.taskListId value asking the server to create a list named after the person. */
export const NEW_TASK_LIST = "__new__";

export type GoogleTaskList = { id: string; title: string };
export type TodoistMember = { id: string; name: string };
export type TodoistProjectOption = { id: string; name: string; shared: boolean; members: TodoistMember[] };
export type TodoistSetup = {
  /** A token has been saved in Setup. */
  connected: boolean;
  user: string | null;
  projects: TodoistProjectOption[];
  error: string | null;
};

/** What the Setup form edits and saves (PUT /api/setup). */
export type SetupForm = {
  calendars: CalendarConfig[];
  people: Person[];
  prefs: Prefs;
  taskSource: TaskSource;
  todoistProjectId: string;
};

/** GET /api/setup: the saved form plus what there is to choose from. */
export type SetupData = SetupForm & {
  /** The Google client id and secret are set in .env. */
  configured: boolean;
  connected: boolean;
  email: string | null;
  googleError: string | null;
  taskLists: GoogleTaskList[];
  todoist: TodoistSetup;
};

export const PALETTE = [
  "#3B82F6",
  "#22C55E",
  "#F59E0B",
  "#EF4444",
  "#A855F7",
  "#EC4899",
  "#F97316",
  "#84CC16",
  "#64748B",
];

export const DEFAULT_PREFS: Prefs = {
  onScreenKeyboard: true,
  theme: "dark",
  // Keep the times in step with pi/screen.sh, which uses them until Setup is first saved.
  screen: { scheduled: true, on: "06:00", off: "23:00" },
};
