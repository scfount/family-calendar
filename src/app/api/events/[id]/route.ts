import { NextResponse } from "next/server";
import { errorStatus } from "@/lib/errors";
import { readEventInput, requireWritable, toGoogleEvent } from "@/lib/eventBody";
import { calendarApi } from "@/lib/google";
import { handle } from "@/lib/http";
import { cacheRemoveEvent, cacheSavedEvent } from "@/lib/sync";

type Ctx = { params: Promise<{ id: string }> };

/** Edits one event. For a repeating event `id` is the single occurrence. */
export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const input = await readEventInput(req);
    const { data } = await calendarApi().events.patch({
      calendarId: input.calendarId,
      eventId: id,
      requestBody: toGoogleEvent(input, true),
    });
    return NextResponse.json(cacheSavedEvent(data, input.calendarId));
  });
}

export async function DELETE(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const calendarId = new URL(req.url).searchParams.get("calendarId") ?? "";
    requireWritable(calendarId);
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
