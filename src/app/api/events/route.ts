import { NextResponse } from "next/server";
import { readEventInput, toGoogleEvent } from "@/lib/eventBody";
import { calendarApi } from "@/lib/google";
import { handle } from "@/lib/http";
import { cacheSavedEvent } from "@/lib/sync";

export async function POST(req: Request) {
  return handle(async () => {
    const input = await readEventInput(req);
    const { data } = await calendarApi().events.insert({
      calendarId: input.calendarId,
      requestBody: toGoogleEvent(input, false),
    });
    return NextResponse.json(cacheSavedEvent(data, input.calendarId), { status: 201 });
  });
}
