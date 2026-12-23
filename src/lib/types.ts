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

export type BoardState = {
  connected: boolean;
  email: string | null;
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
  lastCalendarSync: string | null;
  lastTasksSync: string | null;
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

export const DEFAULT_PREFS: Prefs = { onScreenKeyboard: true, theme: "dark" };
