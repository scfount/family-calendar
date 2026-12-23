import type { calendar_v3 } from "googleapis";
import { readStore } from "@/lib/store";
import { DAY_MS } from "@/lib/dates";
import { errorMessage, errorStatus, httpError } from "@/lib/errors";
import { calendarApi, GOOGLE_EXPIRED, isAuthError } from "@/lib/google";
import { ensureTasksSynced, resetTasks, startTasksPoller, syncTasks } from "@/lib/tasks";
import type { BoardEvent } from "@/lib/types";

/**
 * In-memory cache of Google Calendar events, refreshed by polling every
 * 2 min (incremental via syncToken). Google's push notifications need a
 * public HTTPS endpoint, which a home Pi doesn't have. Tasks live in
 * lib/tasks, one provider per source, with their own poller.
 * Writes from the kiosk go straight to Google and patch this cache directly,
 * so the screen never waits for the next poll to show its own changes.
 */

const CALENDAR_POLL_MS = 2 * 60 * 1000;
/** Re-run a bounded full sync this often so the window keeps sliding forward. */
const FULL_RESYNC_MS = DAY_MS / 2;
const WINDOW_PAST_MS = 31 * DAY_MS;
const WINDOW_FUTURE_MS = 200 * DAY_MS;

type CalendarCache = {
  syncToken: string | null;
  lastFull: number;
  events: Map<string, BoardEvent>;
};

type SyncState = {
  calendars: Map<string, CalendarCache>;
  lastCalendarSync: number | null;
  authError: string | null;
  calendarRun: Promise<void> | null;
  pollerStarted: boolean;
};

const g = globalThis as unknown as { __fcSync?: SyncState };

function state(): SyncState {
  g.__fcSync ??= {
    calendars: new Map(),
    lastCalendarSync: null,
    authError: null,
    calendarRun: null,
    pollerStarted: false,
  };
  return g.__fcSync;
}

// ---------------------------------------------------------------------------
// Mapping Google objects to the app's shapes
// ---------------------------------------------------------------------------

function mapEvent(e: calendar_v3.Schema$Event, calendarId: string): BoardEvent | null {
  if (!e.id) return null;
  const allDay = Boolean(e.start?.date && !e.start?.dateTime);
  const start = e.start?.dateTime ?? e.start?.date;
  const end = e.end?.dateTime ?? e.end?.date;
  if (!start || !end) return null;
  return {
    id: e.id,
    calendarId,
    title: e.summary?.trim() || "(No title)",
    location: e.location ?? null,
    description: e.description ?? null,
    allDay,
    start,
    end,
    recurringEventId: e.recurringEventId ?? null,
  };
}

// ---------------------------------------------------------------------------
// Calendar sync
// ---------------------------------------------------------------------------

async function syncOneCalendar(calendarId: string) {
  const s = state();
  const api = calendarApi();
  const cached = s.calendars.get(calendarId);
  const needFull =
    !cached || !cached.syncToken || Date.now() - cached.lastFull > FULL_RESYNC_MS;

  const run = async (full: boolean) => {
    const events = full ? new Map<string, BoardEvent>() : new Map(cached!.events);
    let pageToken: string | undefined;
    let nextSyncToken: string | null = null;
    do {
      const { data } = await api.events.list({
        calendarId,
        singleEvents: true,
        maxResults: 2500,
        pageToken,
        ...(full
          ? {
              timeMin: new Date(Date.now() - WINDOW_PAST_MS).toISOString(),
              timeMax: new Date(Date.now() + WINDOW_FUTURE_MS).toISOString(),
            }
          : { syncToken: cached!.syncToken! }),
      });
      for (const item of data.items ?? []) {
        if (!item.id) continue;
        if (item.status === "cancelled") {
          events.delete(item.id);
          continue;
        }
        const ev = mapEvent(item, calendarId);
        if (ev) events.set(ev.id, ev);
      }
      pageToken = data.nextPageToken ?? undefined;
      if (data.nextSyncToken) nextSyncToken = data.nextSyncToken;
    } while (pageToken);

    s.calendars.set(calendarId, {
      // Without a token the next poll simply does another bounded full sync.
      syncToken: nextSyncToken,
      lastFull: full ? Date.now() : cached!.lastFull,
      events,
    });
  };

  try {
    await run(needFull);
  } catch (err) {
    // 410 Gone: Google invalidated the sync token -- start over.
    if (!needFull && errorStatus(err) === 410) await run(true);
    else throw err;
  }
}

async function syncCalendars(): Promise<void> {
  const s = state();
  if (s.calendarRun) return s.calendarRun;
  s.calendarRun = (async () => {
    const store = readStore();
    if (!store.google) return;
    const enabled = store.calendars.filter((c) => c.enabled).map((c) => c.id);
    for (const id of s.calendars.keys()) {
      if (!enabled.includes(id)) s.calendars.delete(id);
    }
    let failed = false;
    for (const id of enabled) {
      try {
        await syncOneCalendar(id);
      } catch (err) {
        if (isAuthError(err)) throw err;
        failed = true;
        console.error(`[sync] calendar ${id} failed:`, errorMessage(err));
      }
    }
    if (!failed) s.lastCalendarSync = Date.now();
    s.authError = null;
  })()
    .catch((err) => handleSyncError(err))
    .finally(() => {
      s.calendarRun = null;
    });
  return s.calendarRun;
}

function handleSyncError(err: unknown) {
  if (isAuthError(err)) {
    state().authError = GOOGLE_EXPIRED;
  }
  console.error("[sync] failed:", errorMessage(err));
}

/** Refresh everything now. */
export async function syncAll() {
  await Promise.all([syncCalendars(), syncTasks()]);
}

// ---------------------------------------------------------------------------
// Reading and patching the cache
// ---------------------------------------------------------------------------

/** Called by /api/state: make sure there is something to show after a restart. */
export async function ensureInitialSync() {
  const s = state();
  await Promise.all([readStore().google && s.lastCalendarSync === null ? syncCalendars() : null, ensureTasksSynced()]);
}

export function resetCache() {
  const s = state();
  s.calendars.clear();
  s.lastCalendarSync = null;
  s.authError = null;
  resetTasks();
}

export function snapshot() {
  const s = state();
  const events: BoardEvent[] = [];
  for (const cal of s.calendars.values()) events.push(...cal.events.values());
  return { events, authError: s.authError };
}

/** Cache the event Google returned for a write, and return it in the app's shape. */
export function cacheSavedEvent(data: calendar_v3.Schema$Event, calendarId: string): BoardEvent {
  const ev = mapEvent(data, calendarId);
  if (!ev) throw httpError("Google returned an unexpected event", 502);
  state().calendars.get(calendarId)?.events.set(ev.id, ev);
  return ev;
}

export function cacheRemoveEvent(calendarId: string, id: string) {
  state().calendars.get(calendarId)?.events.delete(id);
}

// ---------------------------------------------------------------------------
// Poller
// ---------------------------------------------------------------------------

export function startPoller() {
  const s = state();
  if (s.pollerStarted) return;
  s.pollerStarted = true;
  void syncCalendars();
  setInterval(() => void syncCalendars(), CALENDAR_POLL_MS);
  startTasksPoller();
  console.log("[sync] polling calendars every 2 min; tasks per source (Google 45 s, Todoist 20 s)");
}
