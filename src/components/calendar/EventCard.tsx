"use client";

import clsx from "clsx";
import { MapPin, Repeat } from "lucide-react";
import type { BoardEvent, CalendarConfig } from "@/lib/types";
import { eventTimeLabel } from "@/lib/dates";

export function calendarColor(calendars: CalendarConfig[], id: string) {
  return calendars.find((c) => c.id === id)?.color ?? "#64748B";
}

/** A full-width event row used in agenda, week and day lists. */
export function EventCard({
  ev,
  day,
  color,
  onTap,
  compact,
  large,
}: {
  ev: BoardEvent;
  day: Date;
  color: string;
  onTap: () => void;
  compact?: boolean;
  /** Bigger text for the Home screen's "Coming up" list. */
  large?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      className={clsx(
        "flex w-full items-stretch gap-4 rounded-2xl bg-zinc-800/80 text-left active:bg-zinc-700",
        compact ? "min-h-16 p-3" : large ? "min-h-24 px-5 py-4" : "min-h-20 p-4"
      )}
    >
      <span className="w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="min-w-0 flex-1">
        <span
          className={clsx(
            "block truncate font-semibold",
            compact ? "text-kiosk-base" : large ? "text-kiosk-xl" : "text-kiosk-lg"
          )}
        >
          {ev.title}
        </span>
        <span className={clsx("flex items-center gap-3 text-zinc-400", large ? "text-kiosk-base" : "text-kiosk-sm")}>
          <span className="shrink-0 whitespace-nowrap">{eventTimeLabel(ev, day)}</span>
          {ev.recurringEventId && <Repeat size={16} />}
          {!compact && ev.location && (
            <span className="flex min-w-0 items-center gap-1 truncate">
              <MapPin size={16} className="shrink-0" />
              <span className="truncate">{ev.location}</span>
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

/** Small pill for month cells; `large` (Week day boxes) is one text size up. */
export function EventPill({
  ev,
  color,
  onTap,
  large,
}: {
  ev: BoardEvent;
  color: string;
  onTap: () => void;
  large?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      className={clsx(
        "flex min-h-9 w-full items-center gap-1.5 truncate rounded-lg px-2 text-left",
        large ? "text-kiosk-base" : "text-kiosk-sm"
      )}
      style={ev.allDay ? { backgroundColor: color, color: "#fff" } : undefined}
    >
      {!ev.allDay && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
      <span className="truncate">{ev.title}</span>
    </button>
  );
}

/** Tinted block with a colored left edge: a timed event in a Week day box. */
export function EventBlock({ ev, color, time, onTap }: { ev: BoardEvent; color: string; time: string; onTap: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      className="h-[68px] w-full shrink-0 overflow-hidden rounded-lg border-l-4 px-2 py-1 text-left text-kiosk-lg leading-tight active:brightness-125"
      style={{ backgroundColor: `${color}33`, borderColor: color }}
    >
      <div className="truncate font-semibold text-zinc-50">{ev.title}</div>
      <div className="truncate text-zinc-300">{time}</div>
    </button>
  );
}
