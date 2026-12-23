"use client";

import clsx from "clsx";
import { useLayoutEffect, useRef, useState } from "react";
import type { BoardEvent, CalendarConfig } from "@/lib/types";
import { eventsOnDay, monthWeeks, sameDay } from "@/lib/dates";
import { EventPill, calendarColor } from "@/components/calendar/EventCard";

// Vertical space inside a day cell (CSS px): date badge + padding, each pill
// row (36px pill + 4px gap), and the "+N more" line.
const CELL_CHROME = 56;
const PILL_ROW = 40;
const MORE_LINE = 26;

export function MonthView({
  anchor,
  events,
  calendars,
  onDay,
  onEvent,
}: {
  anchor: Date;
  events: BoardEvent[];
  calendars: CalendarConfig[];
  onDay: (d: Date) => void;
  onEvent: (ev: BoardEvent) => void;
}) {
  const weeks = monthWeeks(anchor);
  const today = new Date();

  // Fit as many events per day as the row height allows.
  const gridRef = useRef<HTMLDivElement>(null);
  const [gridHeight, setGridHeight] = useState(0);
  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const measure = () => setGridHeight(el.getBoundingClientRect().height);
    measure(); // before first paint, so cells never flash with 1 event
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  const rowHeight = gridHeight / weeks.length;
  const fitsAll = Math.max(1, Math.floor((rowHeight - CELL_CHROME) / PILL_ROW));
  const fitsWithMore = Math.max(1, Math.floor((rowHeight - CELL_CHROME - MORE_LINE) / PILL_ROW));

  return (
    <div className="flex h-full flex-col">
      <div className="grid grid-cols-7 border-b border-zinc-800">
        {weeks[0].map((d) => (
          <div key={d.toISOString()} className="py-2 text-center text-kiosk-base font-semibold text-zinc-400">
            {d.toLocaleDateString([], { weekday: "short" })}
          </div>
        ))}
      </div>
      <div
        ref={gridRef}
        className="grid min-h-0 flex-1 grid-cols-7"
        style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }}
      >
        {weeks.flat().map((d) => {
          const items = eventsOnDay(events, d);
          const shown = items.length <= fitsAll ? items : items.slice(0, fitsWithMore);
          const inMonth = d.getMonth() === anchor.getMonth();
          const isToday = sameDay(d, today);
          return (
            <div
              key={d.toISOString()}
              role="button"
              tabIndex={0}
              onClick={() => onDay(d)}
              className={clsx(
                "flex min-h-0 flex-col gap-1 overflow-hidden border-b border-r border-zinc-800 p-1.5 active:bg-zinc-900",
                !inMonth && "bg-zinc-950/60 opacity-50"
              )}
            >
              <span
                className={clsx(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-kiosk-lg font-semibold",
                  isToday && "bg-blue-600 text-white"
                )}
              >
                {d.getDate()}
              </span>
              {shown.map((ev) => (
                <EventPill
                  key={ev.id}
                  ev={ev}
                  color={calendarColor(calendars, ev.calendarId)}
                  onTap={() => onEvent(ev)}
                />
              ))}
              {items.length > shown.length && (
                <span className="px-2 text-kiosk-sm text-zinc-400">+{items.length - shown.length} more</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
