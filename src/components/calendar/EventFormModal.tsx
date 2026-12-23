"use client";

import { useMemo, useState } from "react";
import type { BoardEvent, EventInput } from "@/lib/types";
import { useBoard } from "@/components/BoardProvider";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Segmented, SelectField, TextField } from "@/components/ui/Field";
import { DatePicker } from "@/components/ui/DatePicker";
import { TimeSelect } from "@/components/ui/TimeSelect";
import { addDays, combine, dayKey, eventEnd, eventStart, parseDayKey, timeValue } from "@/lib/dates";

function defaultTimes(dateKey: string) {
  // Next whole hour today, otherwise 9 AM on the chosen day.
  const now = new Date();
  const isToday = dateKey === dayKey(now);
  const startHour = isToday ? Math.min(now.getHours() + 1, 23) : 9;
  return {
    start: `${String(startHour).padStart(2, "0")}:00`,
    end: `${String(Math.min(startHour + 1, 23)).padStart(2, "0")}:${startHour + 1 > 23 ? "45" : "00"}`,
  };
}

export function EventFormModal({
  ev,
  date,
  onClose,
}: {
  /** Existing event to edit; omit to create. */
  ev?: BoardEvent;
  /** Day to prefill when creating ("YYYY-MM-DD"). */
  date?: string;
  onClose: () => void;
}) {
  const { state, createEvent, updateEvent, toast } = useBoard();
  const writable = useMemo(() => (state?.calendars ?? []).filter((c) => c.writable), [state?.calendars]);

  const initial = useMemo(() => {
    if (ev) {
      const s = eventStart(ev);
      const e = eventEnd(ev);
      return {
        title: ev.title,
        calendarId: ev.calendarId,
        allDay: ev.allDay,
        startDate: dayKey(s),
        // All-day end is exclusive in Google; show the last day inclusive.
        endDate: ev.allDay ? dayKey(addDays(e, -1)) : dayKey(e),
        startTime: ev.allDay ? "09:00" : timeValue(s),
        endTime: ev.allDay ? "10:00" : timeValue(e),
        location: ev.location ?? "",
        description: ev.description ?? "",
      };
    }
    const d = date ?? dayKey(new Date());
    const t = defaultTimes(d);
    return {
      title: "",
      calendarId: writable[0]?.id ?? "",
      allDay: false,
      startDate: d,
      endDate: d,
      startTime: t.start,
      endTime: t.end,
      location: "",
      description: "",
    };
  }, [ev, date, writable]);

  const [f, setF] = useState(initial);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((cur) => ({ ...cur, [k]: v }));

  const setStartDate = (key: string) =>
    setF((cur) => {
      // Keep the event's length when moving its start.
      const shift = Math.round((parseDayKey(key).getTime() - parseDayKey(cur.startDate).getTime()) / 86400000);
      return { ...cur, startDate: key, endDate: dayKey(addDays(parseDayKey(cur.endDate), shift)) };
    });

  const setStartTime = (t: string) =>
    setF((cur) => {
      const oldStart = combine(cur.startDate, cur.startTime).getTime();
      const oldEnd = combine(cur.endDate, cur.endTime).getTime();
      const newStart = combine(cur.startDate, t);
      const newEnd = new Date(newStart.getTime() + Math.max(oldEnd - oldStart, 15 * 60000));
      return { ...cur, startTime: t, endDate: dayKey(newEnd), endTime: timeValue(newEnd) };
    });

  const save = async () => {
    if (!f.title.trim()) return toast("Add a title", { tone: "error" });
    if (!f.calendarId) return toast("Choose a calendar", { tone: "error" });
    let input: EventInput;
    if (f.allDay) {
      if (f.endDate < f.startDate) return toast("End date is before the start", { tone: "error" });
      input = {
        calendarId: f.calendarId,
        title: f.title,
        location: f.location,
        description: f.description,
        allDay: true,
        start: f.startDate,
        end: dayKey(addDays(parseDayKey(f.endDate), 1)),
      };
    } else {
      const s = combine(f.startDate, f.startTime);
      const e = combine(f.endDate, f.endTime);
      if (e <= s) return toast("End time must be after the start", { tone: "error" });
      input = {
        calendarId: f.calendarId,
        title: f.title,
        location: f.location,
        description: f.description,
        allDay: false,
        start: s.toISOString(),
        end: e.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };
    }
    setSaving(true);
    try {
      if (ev) await updateEvent(ev.id, input);
      else await createEvent(input);
      toast(ev ? "Event updated" : "Event added");
      onClose();
    } catch {
      setSaving(false); // error toast already shown
    }
  };

  if (writable.length === 0) {
    return (
      <Modal title="New event" onClose={onClose}>
        <p className="text-kiosk-lg text-zinc-300">
          None of the shown calendars can be edited by this account. Pick a calendar you own in Setup.
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      title={ev ? "Edit event" : "New event"}
      onClose={onClose}
      footer={
        <>
          <Button size="lg" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button size="lg" variant="primary" className="flex-1" disabled={saving} onClick={save}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <TextField label="Title" value={f.title} onChange={(v) => set("title", v)} autoFocus={!ev} />
        {!ev && writable.length > 1 && (
          <SelectField
            label="Calendar"
            value={f.calendarId}
            onChange={(v) => set("calendarId", v)}
            options={writable.map((c) => ({ value: c.id, label: c.name }))}
          />
        )}
        <Segmented
          value={f.allDay ? "allday" : "timed"}
          onChange={(v) => set("allDay", v === "allday")}
          options={[
            { value: "timed", label: "Timed" },
            { value: "allday", label: "All day" },
          ]}
        />
        <div className="grid grid-cols-2 gap-4">
          <DatePicker label="Starts" value={f.startDate} onChange={setStartDate} />
          {f.allDay ? (
            <DatePicker label="Ends" value={f.endDate} onChange={(v) => set("endDate", v)} />
          ) : (
            <TimeSelect label="Start time" value={f.startTime} onChange={setStartTime} />
          )}
        </div>
        {!f.allDay && (
          <div className="grid grid-cols-2 gap-4">
            <DatePicker label="Ends" value={f.endDate} onChange={(v) => set("endDate", v)} />
            <TimeSelect label="End time" value={f.endTime} onChange={(v) => set("endTime", v)} />
          </div>
        )}
        <TextField label="Location" value={f.location} onChange={(v) => set("location", v)} />
        <TextField label="Notes" value={f.description} onChange={(v) => set("description", v)} multiline />
      </div>
    </Modal>
  );
}
