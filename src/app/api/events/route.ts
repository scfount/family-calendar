import { NextResponse } from "next/server";
import { calendarApi } from "@/lib/google";
import { handle, jsonError, readJson } from "@/lib/http";
import { readStore } from "@/lib/store";
import { cachePutEvent, mapEvent } from "@/lib/sync";
import { toGoogleEvent, validateEventInput } from "@/lib/eventBody";
import type { EventInput } from "@/lib/types";

export async function POST(req: Request) {
  return handle(async () => {
    const input = await readJson<EventInput>(req);
    const invalid = validateEventInput(input);
    if (invalid) return jsonError(invalid, 400);
    const cal = readStore().calendars.find((c) => c.id === input.calendarId && c.enabled);
    if (!cal?.writable) return jsonError("That calendar is read-only", 403);

    const { data } = await calendarApi().events.insert({
      calendarId: input.calendarId,
      requestBody: toGoogleEvent(input, false),
    });
    const ev = mapEvent(data, input.calendarId);
    if (!ev) return jsonError("Google returned an unexpected event", 502);
    cachePutEvent(ev);
    return NextResponse.json(ev, { status: 201 });
  });
}
