"use client";

import { Clock, MapPin, Pencil, Repeat, Trash2 } from "lucide-react";
import { useState } from "react";
import type { BoardEvent } from "@/lib/types";
import { useBoard } from "@/components/BoardProvider";
import { ConfirmModal, Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { addDays, eventEnd, eventStart, formatTime, sameDay } from "@/lib/dates";

function whenLabel(ev: BoardEvent) {
  const s = eventStart(ev);
  const e = eventEnd(ev);
  const day = (d: Date) => d.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  if (ev.allDay) {
    const last = addDays(e, -1);
    return sameDay(s, last) ? `${day(s)} · All day` : `${day(s)} – ${day(last)}`;
  }
  return sameDay(s, e)
    ? `${day(s)} · ${formatTime(s)} – ${formatTime(e)}`
    : `${day(s)} ${formatTime(s)} – ${day(e)} ${formatTime(e)}`;
}

export function EventDetailModal({
  ev,
  onClose,
  onEdit,
}: {
  ev: BoardEvent;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { state, deleteEvent, toast } = useBoard();
  const [confirming, setConfirming] = useState(false);
  const cal = state?.calendars.find((c) => c.id === ev.calendarId);

  if (confirming) {
    return (
      <ConfirmModal
        title="Delete event?"
        message={
          <>
            <strong className="text-zinc-100">{ev.title}</strong> will be deleted from Google Calendar
            {ev.recurringEventId ? " (this occurrence only)." : "."}
          </>
        }
        confirmLabel="Delete"
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          onClose();
          deleteEvent(ev).then(
            () => toast("Event deleted"),
            () => {}
          );
        }}
      />
    );
  }

  return (
    <Modal
      title={ev.title}
      onClose={onClose}
      footer={
        cal?.writable ? (
          <>
            <Button size="lg" variant="danger" className="flex-1" onClick={() => setConfirming(true)}>
              <Trash2 size={30} /> Delete
            </Button>
            <Button size="lg" variant="primary" className="flex-1" onClick={onEdit}>
              <Pencil size={30} /> Edit
            </Button>
          </>
        ) : undefined
      }
    >
      <div className="space-y-5 text-kiosk-lg">
        <div className="flex items-start gap-4">
          <Clock size={30} className="mt-0.5 shrink-0 text-zinc-400" />
          <span>{whenLabel(ev)}</span>
        </div>
        {ev.recurringEventId && (
          <div className="flex items-start gap-4 text-zinc-300">
            <Repeat size={30} className="mt-0.5 shrink-0 text-zinc-400" />
            <span>Repeating event. Changes here apply to this occurrence only.</span>
          </div>
        )}
        {ev.location && (
          <div className="flex items-start gap-4">
            <MapPin size={30} className="mt-0.5 shrink-0 text-zinc-400" />
            <span>{ev.location}</span>
          </div>
        )}
        <div className="flex items-center gap-4 text-zinc-300">
          <span className="ml-1.5 h-5 w-5 rounded-full" style={{ backgroundColor: cal?.color }} />
          <span>{cal?.name ?? "Calendar"}{cal && !cal.writable ? " (read-only)" : ""}</span>
        </div>
        {ev.description && (
          <p className="whitespace-pre-wrap rounded-2xl bg-zinc-800 p-5 text-kiosk-base text-zinc-300">
            {ev.description.replace(/<[^>]+>/g, "")}
          </p>
        )}
      </div>
    </Modal>
  );
}
