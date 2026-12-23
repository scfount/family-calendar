"use client";

import clsx from "clsx";
import { ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import type { BoardEvent, CalendarConfig } from "@/lib/types";
import { addDays, eventEnd, eventStart, eventsOnDay, formatTime, sameDay, startOfDay } from "@/lib/dates";
import { EventBlock, EventPill, calendarColor } from "@/components/calendar/EventCard";

// Vertical space inside a day box (CSS px), each item including its 8px gap.
const BOX_CHROME = 64; // 8px padding top + bottom, date header (40px) + gap
const BAR_ROW = 44; // all-day bar (36px)
const BLOCK_ROW = 76; // timed block (68px)
const MORE_LINE = 34;

/** Timed and within one day: drawn as a block. All-day and multi-day events are bars. */
function isTimedBlock(ev: BoardEvent) {
  if (ev.allDay) return false;
  const s = eventStart(ev);
  const e = eventEnd(ev);
  return sameDay(s, e) || e.getTime() === addDays(startOfDay(s), 1).getTime();
}

const rowHeight = (ev: BoardEvent) => (isTimedBlock(ev) ? BLOCK_ROW : BAR_ROW);

/** How many of `items` fit in `space`, leaving room for "+N more" if not all do. */
function fitCount(items: BoardEvent[], space: number) {
  const total = items.reduce((sum, ev) => sum + rowHeight(ev), 0);
  if (total <= space) return items.length;
  let used = MORE_LINE;
  let n = 0;
  while (n < items.length && used + rowHeight(items[n]) <= space) used += rowHeight(items[n++]);
  return n;
}

const shortDate = (d: Date) => d.toLocaleDateString([], { month: "short", day: "numeric" });

/** "Week": the start day and the next six in a 2x4 grid; the 8th box pages ahead a week. */
export function WeekView({
  start,
  events,
  calendars,
  onDay,
  onEvent,
  onNext,
}: {
  start: Date;
  events: BoardEvent[];
  calendars: CalendarConfig[];
  onDay: (d: Date) => void;
  onEvent: (ev: BoardEvent) => void;
  onNext: () => void;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const today = new Date();

  const gridRef = useRef<HTMLDivElement>(null);
  const [gridHeight, setGridHeight] = useState(0);
  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const measure = () => setGridHeight(el.getBoundingClientRect().height);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  const space = gridHeight / 2 - BOX_CHROME;

  return (
    <div ref={gridRef} className="grid h-full grid-cols-[repeat(4,minmax(0,1fr))] grid-rows-[repeat(2,minmax(0,1fr))]">
      {days.map((d) => {
        // All-day and multi-day events first, as bars; then timed blocks.
        const all = eventsOnDay(events, d);
        const items = [...all.filter((ev) => !isTimedBlock(ev)), ...all.filter(isTimedBlock)];
        const shown = items.slice(0, fitCount(items, space));
        const isToday = sameDay(d, today);
        return (
          <div
            key={d.toISOString()}
            role="button"
            tabIndex={0}
            onClick={() => onDay(d)}
            className="flex min-h-0 flex-col gap-2 overflow-hidden border-b border-r border-zinc-800 p-2 active:bg-zinc-900"
          >
            <div className="flex h-10 shrink-0 items-center gap-2">
              <span
                className={clsx(
                  "flex h-10 min-w-10 items-center justify-center rounded-full px-1 text-kiosk-lg font-bold",
                  isToday && "bg-blue-600 text-white"
                )}
              >
                {d.getDate()}
              </span>
              <span className={clsx("text-kiosk-lg font-semibold", isToday ? "text-blue-300 light:text-blue-700" : "text-zinc-300")}>
                {d.toLocaleDateString([], { weekday: "short" })}
                {isToday && " · Today"}
              </span>
            </div>
            {shown.map((ev) => {
              const color = calendarColor(calendars, ev.calendarId);
              return !isTimedBlock(ev) ? (
                <EventPill key={ev.id} ev={{ ...ev, allDay: true }} color={color} onTap={() => onEvent(ev)} large />
              ) : (
                <EventBlock
                  key={ev.id}
                  ev={ev}
                  color={color}
                  time={formatTime(eventStart(ev))}
                  onTap={() => onEvent(ev)}
                />
              );
            })}
            {items.length > shown.length && (
              <span className="px-2 text-kiosk-base text-zinc-400">+{items.length - shown.length} more</span>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={onNext}
        className="flex items-center justify-center gap-3 border-b border-zinc-800 bg-zinc-900 text-kiosk-xl font-semibold text-zinc-200 active:bg-zinc-800"
      >
        {shortDate(addDays(start, 7))} – {shortDate(addDays(start, 13))}
        <ChevronRight size={36} />
      </button>
    </div>
  );
}
