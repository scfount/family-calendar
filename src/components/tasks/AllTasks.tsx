"use client";

import { Plus } from "lucide-react";
import { useBoard } from "@/components/BoardProvider";
import { Button } from "@/components/ui/Button";
import { canHoldTasks } from "@/lib/taskView";
import { TaskCard } from "@/components/tasks/TaskCard";

/** One neutral checkbox color for everyone (a theme gray); the initial badge shows whose task it is. */
const CHECK_COLOR = "rgb(var(--zinc-400))";

/** Everyone's to-dos in one list, each marked with whose it is. */
export function AllTasks() {
  const { state } = useBoard();
  if (!state) return null;

  const people = new Map(state.people.map((p) => [p.id, p]));
  const canAdd = state.people.some((p) => canHoldTasks(p, state.taskSource));
  const missing =
    state.taskSource === "todoist"
      ? "No Todoist members set. Pick them in Setup."
      : "No task lists set. Pick them in Setup.";

  return (
    <TaskCard
      // Tasks due at the same time follow the people's order.
      tasks={state.people.flatMap((p) => state.tasks[p.id] ?? [])}
      problem={canAdd ? null : missing}
      rowStyle={(t) => ({ color: CHECK_COLOR, owner: people.get(t.personId) })}
      header={(openCount, addTask) => (
        <>
          <h2 className="text-kiosk-xl font-bold">Tasks</h2>
          <span className="flex-1 text-kiosk-lg text-zinc-400">{openCount}</span>
          <Button variant="ghost" disabled={!canAdd} onClick={addTask}>
            <Plus size={30} /> Task
          </Button>
        </>
      )}
    />
  );
}
