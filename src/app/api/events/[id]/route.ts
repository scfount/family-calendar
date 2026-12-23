import { NextResponse } from "next/server";
import { calendarApi, errorStatus } from "@/lib/google";
import { handle, jsonError, readJson } from "@/lib/http";
import { readStore } from "@/lib/store";
import { cacheRemoveEvent, cachePutEvent, mapEvent } from "@/lib/sync";
import { toGoogleEvent, validateEventInput } from "@/lib/eventBody";
import type { EventInput } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

function writableCalendar(calendarId: string | null) {
  return readStore().calendars.find((c) => c.id === calendarId && c.enabled && c.writable);
}

/** Edits one event. For a repeating event `id` is the single occurrence. */
export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const input = await readJson<EventInput>(req);
    const invalid = validateEventInput(input);
    if (invalid) return jsonError(invalid, 400);
    if (!writableCalendar(input.calendarId)) return jsonError("That calendar is read-only", 403);

    const { data } = await calendarApi().events.patch({
      calendarId: input.calendarId,
      eventId: id,
      requestBody: toGoogleEvent(input, true),
    });
    const ev = mapEvent(data, input.calendarId);
    if (!ev) return jsonError("Google returned an unexpected event", 502);
    cachePutEvent(ev);
    return NextResponse.json(ev);
  });
}

export async function DELETE(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const calendarId = new URL(req.url).searchParams.get("calendarId");
    if (!calendarId || !writableCalendar(calendarId)) {
      return jsonError("That calendar is read-only", 403);
    }
    try {
      await calendarApi().events.delete({ calendarId, eventId: id });
    } catch (err) {
      // Already gone on Google's side: treat as success.
      if (errorStatus(err) !== 404 && errorStatus(err) !== 410) throw err;
    }
    cacheRemoveEvent(calendarId, id);
    return NextResponse.json({ ok: true });
  });
}
