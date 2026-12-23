"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import type { BoardTask, Person } from "@/lib/types";
import { useBoard } from "@/components/BoardProvider";
import { canHoldTasks, splitVisible } from "@/lib/taskView";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { TaskRow, useTaskToggle } from "@/components/tasks/TaskRow";

/** One person's to-do list: open tasks by due date, then today's completed ones. */
export function TaskColumn({ person }: { person: Person }) {
  const { state } = useBoard();
  const toggle = useTaskToggle();
  const [form, setForm] = useState<{ task?: BoardTask } | null>(null);
  const todoist = state?.taskSource === "todoist";
  const hasColumn = canHoldTasks(person, state?.taskSource);
  const { open, doneToday } = splitVisible(state?.tasks[person.id] ?? []);

  const row = (t: BoardTask) => (
    <TaskRow
      key={t.id}
      task={t}
      color={person.color}
      onToggle={() => toggle(t)}
      onOpen={() => setForm({ task: t })}
    />
  );

  return (
    <section className="flex min-h-0 flex-col rounded-3xl bg-zinc-900 ring-1 ring-zinc-800">
      <header className="flex items-center gap-3 border-b border-zinc-800 py-2 pl-5 pr-2">
        <span className="h-5 w-5 shrink-0 rounded-full" style={{ backgroundColor: person.color }} />
        <h3 className="min-w-0 flex-1 truncate text-kiosk-xl font-bold">
          {person.name}
        </h3>
        <span className="text-kiosk-base text-zinc-400">{open.length}</span>
        <button
          type="button"
          aria-label={`Add task for ${person.name}`}
          disabled={!hasColumn}
          onClick={() => setForm({})}
          className="flex h-16 w-16 items-center justify-center rounded-2xl active:bg-zinc-800"
          style={{ color: person.color }}
        >
          <Plus size={34} strokeWidth={2.5} />
        </button>
      </header>
      <div className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {!hasColumn && (
          <p className="p-3 text-kiosk-base text-zinc-500">
            {todoist ? "No Todoist member set. Pick one in Setup." : "No task list set. Pick one in Setup."}
          </p>
        )}
        {hasColumn && open.length === 0 && <p className="p-3 text-kiosk-base text-zinc-500">All done!</p>}
        {open.map(row)}
        {doneToday.length > 0 && <div className="space-y-2 pt-2">{doneToday.map(row)}</div>}
      </div>
      {form && <TaskFormModal person={person} task={form.task} onClose={() => setForm(null)} />}
    </section>
  );
}
