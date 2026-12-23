import type { calendar_v3 } from "googleapis";
import { httpError } from "@/lib/errors";
import { readJson } from "@/lib/http";
import { readStore } from "@/lib/store";
import type { EventInput } from "@/lib/types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validateEventInput(i: EventInput): string | null {
  if (!i || typeof i !== "object") return "Missing event";
  if (!i.calendarId) return "Choose a calendar";
  if (!i.title?.trim()) return "Add a title";
  if (i.allDay) {
    if (!DATE_RE.test(i.start) || !DATE_RE.test(i.end)) return "Invalid dates";
    if (i.end <= i.start) return "End must be after start";
  } else {
    const s = Date.parse(i.start);
    const e = Date.parse(i.end);
    if (Number.isNaN(s) || Number.isNaN(e)) return "Invalid times";
    if (e <= s) return "End must be after start";
  }
  return null;
}

/** Throws unless the calendar is shown on the board and can be edited. */
export function requireWritable(calendarId: string | null) {
  const ok = readStore().calendars.some((c) => c.id === calendarId && c.enabled && c.writable);
  if (!ok) throw httpError("That calendar is read-only", 403);
}

/** The request's event, checked: valid fields, on a calendar we may write to. */
export async function readEventInput(req: Request): Promise<EventInput> {
  const input = await readJson<EventInput>(req);
  const invalid = validateEventInput(input);
  if (invalid) throw httpError(invalid, 400);
  requireWritable(input.calendarId);
  return input;
}

/**
 * Google event body. For a patch every start/end field is sent explicitly
 * (null clears it), so switching between all-day and timed works.
 */
export function toGoogleEvent(i: EventInput, forPatch: boolean): calendar_v3.Schema$Event {
  const time = (value: string): calendar_v3.Schema$EventDateTime =>
    i.allDay
      ? forPatch
        ? { date: value, dateTime: null, timeZone: null }
        : { date: value }
      : forPatch
        ? { dateTime: value, date: null, timeZone: i.timeZone ?? null }
        : { dateTime: value, ...(i.timeZone ? { timeZone: i.timeZone } : {}) };
  return {
    summary: i.title.trim(),
    location: i.location?.trim() || (forPatch ? null : undefined),
    description: i.description?.trim() || (forPatch ? null : undefined),
    start: time(i.start),
    end: time(i.end),
  };
}
