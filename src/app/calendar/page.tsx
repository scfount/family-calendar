"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useBoard } from "@/components/BoardProvider";
import { BoardGate } from "@/components/ConnectPrompt";
import { AgendaList } from "@/components/calendar/AgendaList";
import { MonthView } from "@/components/calendar/MonthView";
import { WeekView } from "@/components/calendar/WeekView";
import { useEventDialogs } from "@/components/calendar/useEventDialogs";
import { Button, IconButton } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Field";
import { addDays, addMonths, startOfDay } from "@/lib/dates";

type View = "month" | "week" | "agenda";
const AGENDA_DAYS = 30;

export default function CalendarPage() {
  const { state } = useBoard();
  const { openDetail, openNew, openDay, dialogs } = useEventDialogs();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));

  useEffect(() => {
    const saved =
      new URLSearchParams(window.location.search).get("view") ?? localStorage.getItem("fc:calendarView");
    // "days7" was this view's name before it replaced the old week grid.
    setView(saved === "month" || saved === "agenda" ? saved : "week");
  }, []);
  const changeView = (v: View) => {
    setView(v);
    localStorage.setItem("fc:calendarView", v);
  };

  const step = (dir: 1 | -1) =>
    setAnchor((a) =>
      view === "month"
        ? addMonths(a, dir)
        : view === "agenda"
          ? addDays(a, AGENDA_DAYS * dir)
          : addDays(a, 7 * dir)
    );

  const title = (() => {
    if (view === "month") return anchor.toLocaleDateString([], { month: "long", year: "numeric" });
    if (view === "week") {
      const fmt = (d: Date) => d.toLocaleDateString([], { month: "short", day: "numeric" });
      return `${fmt(anchor)} – ${fmt(addDays(anchor, 6))}`;
    }
    return `From ${anchor.toLocaleDateString([], { month: "long", day: "numeric" })}`;
  })();

  return (
    <BoardGate>
      {state && (
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-3 border-b border-zinc-800 px-5 py-3">
            <IconButton label="Previous" onClick={() => step(-1)}>
              <ChevronLeft size={36} />
            </IconButton>
            <IconButton label="Next" onClick={() => step(1)}>
              <ChevronRight size={36} />
            </IconButton>
            <Button onClick={() => setAnchor(startOfDay(new Date()))}>Today</Button>
            <h2 className="ml-3 min-w-0 flex-1 truncate text-kiosk-2xl font-bold">{title}</h2>
            <div className="w-[420px]">
              <Segmented
                value={view}
                onChange={changeView}
                size="md"
                options={[
                  { value: "month", label: "Month" },
                  { value: "week", label: "Week" },
                  { value: "agenda", label: "Agenda" },
                ]}
              />
            </div>
            <Button variant="primary" onClick={() => openNew(anchor)}>
              <Plus size={30} /> Event
            </Button>
          </div>
          <div className="min-h-0 flex-1">
            {view === "month" && (
              <MonthView
                anchor={anchor}
                events={state.events}
                calendars={state.calendars}
                onDay={openDay}
                onEvent={openDetail}
              />
            )}
            {view === "week" && (
              <WeekView
                start={anchor}
                events={state.events}
                calendars={state.calendars}
                onDay={openDay}
                onEvent={openDetail}
                onNext={() => step(1)}
              />
            )}
            {view === "agenda" && (
              <div className="no-scrollbar h-full overflow-y-auto p-6">
                <AgendaList
                  events={state.events}
                  calendars={state.calendars}
                  from={anchor}
                  days={AGENDA_DAYS}
                  onEvent={openDetail}
                  onDay={openDay}
                  large
                />
              </div>
            )}
          </div>
          {dialogs}
        </div>
      )}
    </BoardGate>
  );
}
