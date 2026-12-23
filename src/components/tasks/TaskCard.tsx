"use client";

import { useState, type ReactNode } from "react";
import type { BoardTask, Person } from "@/lib/types";
import { splitVisible } from "@/lib/taskView";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { TaskRow, useTaskToggle } from "@/components/tasks/TaskRow";

/**
 * A card listing tasks: open ones by due date, then the ones completed today,
 * with the add/edit dialog. The caller supplies the header and row look.
 */
export function TaskCard({
  tasks,
  person,
  header,
  problem,
  rowStyle,
}: {
  tasks: BoardTask[];
  /** Whose card this is; new tasks start on them. */
  person?: Person;
  header: (openCount: number, addTask: () => void) => ReactNode;
  /** Shown when tasks can't be added here (e.g. no list chosen in Setup). */
  problem: string | null;
  rowStyle: (task: BoardTask) => { color: string; owner?: Person };
}) {
  const toggle = useTaskToggle();
  const [form, setForm] = useState<{ task?: BoardTask } | null>(null);
  const { open, doneToday } = splitVisible(tasks);
  const message = problem ?? (open.length === 0 ? "All done!" : null);

  const row = (t: BoardTask) => (
    <TaskRow key={t.id} task={t} {...rowStyle(t)} onToggle={() => toggle(t)} onOpen={() => setForm({ task: t })} />
  );

  return (
    <section className="flex min-h-0 flex-col rounded-3xl bg-zinc-900 ring-1 ring-zinc-800">
      <header className="flex items-center gap-3 border-b border-zinc-800 py-2 pl-6 pr-2">
        {header(open.length, () => setForm({}))}
      </header>
      <div className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {message && <p className="p-3 text-kiosk-base text-zinc-500">{message}</p>}
        {open.map(row)}
        {doneToday.length > 0 && <div className="space-y-2 pt-2">{doneToday.map(row)}</div>}
      </div>
      {form && <TaskFormModal person={person} task={form.task} onClose={() => setForm(null)} />}
    </section>
  );
}
