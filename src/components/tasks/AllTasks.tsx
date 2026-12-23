"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import type { BoardTask } from "@/lib/types";
import { useBoard } from "@/components/BoardProvider";
import { Button } from "@/components/ui/Button";
import { canHoldTasks, splitVisible } from "@/lib/taskView";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { TaskRow, useTaskToggle } from "@/components/tasks/TaskRow";

/** One neutral checkbox color for everyone (a theme gray); the initial badge shows whose task it is. */
const CHECK_COLOR = "rgb(var(--zinc-400))";

/** Everyone's to-dos in one list, soonest due first, each marked with whose it is. */
export function AllTasks() {
  const { state } = useBoard();
  const toggle = useTaskToggle();
  const [form, setForm] = useState<{ task?: BoardTask } | null>(null);
  if (!state) return null;

  const people = new Map(state.people.map((p) => [p.id, p]));
  const anyEligible = state.people.some((p) => canHoldTasks(p, state.taskSource));
  // Tasks due at the same time follow the people's order.
  const { open, doneToday } = splitVisible(state.people.flatMap((p) => state.tasks[p.id] ?? []));

  const row = (t: BoardTask) => {
    const owner = people.get(t.personId)!;
    return (
      <TaskRow
        key={t.id}
        task={t}
        color={CHECK_COLOR}
        owner={owner}
        onToggle={() => toggle(t)}
        onOpen={() => setForm({ task: t })}
      />
    );
  };

  return (
    <section className="flex min-h-0 flex-col rounded-3xl bg-zinc-900 ring-1 ring-zinc-800">
      <header className="flex items-center gap-3 border-b border-zinc-800 py-2 pl-6 pr-2">
        <h2 className="text-kiosk-xl font-bold">Tasks</h2>
        <span className="flex-1 text-kiosk-lg text-zinc-400">{open.length}</span>
        <Button variant="ghost" disabled={!anyEligible} onClick={() => setForm({})}>
          <Plus size={30} /> Task
        </Button>
      </header>
      <div className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {!anyEligible ? (
          <p className="p-3 text-kiosk-base text-zinc-500">
            {state.taskSource === "todoist"
              ? "No Todoist members set. Pick them in Setup."
              : "No task lists set. Pick them in Setup."}
          </p>
        ) : (
          open.length === 0 && <p className="p-3 text-kiosk-base text-zinc-500">All done!</p>
        )}
        {open.map(row)}
        {doneToday.length > 0 && <div className="space-y-2 pt-2">{doneToday.map(row)}</div>}
      </div>
      {form && <TaskFormModal task={form.task} onClose={() => setForm(null)} />}
    </section>
  );
}
