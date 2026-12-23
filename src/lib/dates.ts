import type { BoardEvent } from "@/lib/types";

// Date helpers in local time: the kiosk browser and the container (TZ) both
// run in the household's timezone.

export const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" for a local date. */
export function dayKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight of a "YYYY-MM-DD" key (never `new Date(key)`, which is UTC). */
export function parseDayKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
}

export function addMonths(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

export function sameDay(a: Date, b: Date) {
  return dayKey(a) === dayKey(b);
}

/** The Sunday on or before `d`. */
function startOfWeek(d: Date) {
  const s = startOfDay(d);
  return addDays(s, -s.getDay());
}

/** 6 weeks of days covering the month that contains `anchor` (fixed size, for pickers). */
export function monthGrid(anchor: Date) {
  const first = startOfWeek(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

/** Only the weeks that contain days of `anchor`'s month (4-6 rows). */
export function monthWeeks(anchor: Date): Date[][] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const daysInMonth = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
  const rows = Math.ceil((first.getDay() + daysInMonth) / 7);
  const start = startOfWeek(first);
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => addDays(start, r * 7 + c))
  );
}

export function eventStart(ev: BoardEvent) {
  return ev.allDay ? parseDayKey(ev.start) : new Date(ev.start);
}

export function eventEnd(ev: BoardEvent) {
  return ev.allDay ? parseDayKey(ev.end) : new Date(ev.end);
}

/** Events overlapping a local day: all-day first, then by start time. */
export function eventsOnDay(events: BoardEvent[], day: Date) {
  const s = startOfDay(day).getTime();
  const e = addDays(startOfDay(day), 1).getTime();
  return events
    .filter((ev) => eventStart(ev).getTime() < e && eventEnd(ev).getTime() > s)
    .sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return eventStart(a).getTime() - eventStart(b).getTime();
    });
}

export function formatTime(d: Date) {
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** "Dec 24" */
export function formatShortDate(d: Date) {
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

/** Short time label for an event as seen on a given day. */
export function eventTimeLabel(ev: BoardEvent, day: Date) {
  if (ev.allDay) return "All day";
  const start = eventStart(ev);
  const end = eventEnd(ev);
  const startsToday = sameDay(start, day);
  const endsToday = sameDay(end, day) || end.getTime() === addDays(startOfDay(day), 1).getTime();
  if (startsToday && endsToday) return `${formatTime(start)} – ${formatTime(end)}`;
  if (startsToday) return `${formatTime(start)} →`;
  if (endsToday) return `→ ${formatTime(end)}`;
  return "All day";
}

export function formatDayHeading(d: Date) {
  const today = startOfDay(new Date());
  const diff = Math.round((startOfDay(d).getTime() - today.getTime()) / DAY_MS);
  const label = d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
  if (diff === 0) return `Today · ${label}`;
  if (diff === 1) return `Tomorrow · ${label}`;
  return label;
}

/** "HH:MM" (24h) for a Date. */
export function timeValue(d: Date) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function combine(dateKey: string, time: string) {
  const d = parseDayKey(dateKey);
  const [h, m] = time.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

export function shortId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
