"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import type { BoardEvent } from "@/lib/types";
import { useBoard } from "@/components/BoardProvider";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { dayKey, eventsOnDay, formatDayHeading } from "@/lib/dates";
import { EventDetailModal } from "@/components/calendar/EventDetailModal";
import { EventFormModal } from "@/components/calendar/EventFormModal";
import { EventCard, calendarColor } from "@/components/calendar/EventCard";

type Dialog =
  | { kind: "detail"; ev: BoardEvent }
  | { kind: "form"; ev?: BoardEvent; date?: string }
  | { kind: "day"; day: Date }
  | null;

/** Shared state for the event dialogs used by Home and Calendar. */
export function useEventDialogs() {
  const { state } = useBoard();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);

  const openDetail = (ev: BoardEvent) => setDialog({ kind: "detail", ev });
  const openNew = (date?: Date) => setDialog({ kind: "form", date: date ? dayKey(date) : undefined });
  const openDay = (day: Date) => setDialog({ kind: "day", day });

  let element: React.ReactNode = null;
  if (dialog?.kind === "detail") {
    element = (
      <EventDetailModal ev={dialog.ev} onClose={close} onEdit={() => setDialog({ kind: "form", ev: dialog.ev })} />
    );
  } else if (dialog?.kind === "form") {
    element = <EventFormModal ev={dialog.ev} date={dialog.date} onClose={close} />;
  } else if (dialog?.kind === "day" && state) {
    const day = dialog.day;
    const events = eventsOnDay(state.events, day);
    element = (
      <Modal
        title={formatDayHeading(day)}
        onClose={close}
        footer={
          <Button size="lg" variant="primary" className="flex-1" onClick={() => setDialog({ kind: "form", date: dayKey(day) })}>
            <Plus size={32} /> Add event
          </Button>
        }
      >
        {events.length === 0 ? (
          <p className="text-kiosk-lg text-zinc-400">Nothing scheduled.</p>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <EventCard
                key={ev.id}
                ev={ev}
                day={day}
                color={calendarColor(state.calendars, ev.calendarId)}
                onTap={() => openDetail(ev)}
              />
            ))}
          </div>
        )}
      </Modal>
    );
  }

  return { openDetail, openNew, openDay, dialogs: element };
}
