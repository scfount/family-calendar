"use client";

import clsx from "clsx";
import type { BoardEvent, CalendarConfig } from "@/lib/types";
import { addDays, eventsOnDay, formatDayHeading, sameDay, startOfDay } from "@/lib/dates";
import { EventCard, calendarColor } from "@/components/calendar/EventCard";

/**
 * Events grouped by day. Days without events are skipped, except today,
 * which always shows so the screen never looks broken.
 */
export function AgendaList({
  events,
  calendars,
  from,
  days,
  onEvent,
  onDay,
  large,
}: {
  events: BoardEvent[];
  calendars: CalendarConfig[];
  from: Date;
  days: number;
  onEvent: (ev: BoardEvent) => void;
  onDay: (day: Date) => void;
  large?: boolean;
}) {
  const today = startOfDay(new Date());
  const groups = Array.from({ length: days }, (_, i) => addDays(startOfDay(from), i))
    .map((day) => ({ day, items: eventsOnDay(events, day) }))
    .filter((g) => g.items.length > 0 || sameDay(g.day, today));

  if (groups.length === 0) {
    return <p className="p-6 text-kiosk-lg text-zinc-500">Nothing scheduled.</p>;
  }

  return (
    <div className="space-y-6">
      {groups.map(({ day, items }) => (
        <section key={day.toISOString()}>
          <button
            type="button"
            onClick={() => onDay(day)}
            className={clsx(
              "mb-3 min-h-14 text-left text-kiosk-xl font-bold",
              sameDay(day, today) ? "text-blue-400 light:text-blue-700" : "text-zinc-200"
            )}
          >
            {formatDayHeading(day)}
          </button>
          {items.length === 0 ? (
            <p className="text-kiosk-lg text-zinc-500">Nothing scheduled today.</p>
          ) : (
            <div className="space-y-3">
              {items.map((ev) => (
                <EventCard
                  key={ev.id}
                  ev={ev}
                  day={day}
                  color={calendarColor(calendars, ev.calendarId)}
                  onTap={() => onEvent(ev)}
                  large={large}
                />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
