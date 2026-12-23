"use client";

import { Plus } from "lucide-react";
import type { Person } from "@/lib/types";
import { useBoard } from "@/components/BoardProvider";
import { IconButton } from "@/components/ui/Button";
import { canHoldTasks } from "@/lib/taskView";
import { TaskCard } from "@/components/tasks/TaskCard";

/** One person's to-do list. */
export function TaskColumn({ person }: { person: Person }) {
  const { state } = useBoard();
  if (!state) return null;

  const canAdd = canHoldTasks(person, state.taskSource);
  const missing =
    state.taskSource === "todoist"
      ? "No Todoist member set. Pick one in Setup."
      : "No task list set. Pick one in Setup.";

  return (
    <TaskCard
      tasks={state.tasks[person.id] ?? []}
      person={person}
      problem={canAdd ? null : missing}
      rowStyle={() => ({ color: person.color })}
      header={(openCount, addTask) => (
        <>
          <span className="h-5 w-5 shrink-0 rounded-full" style={{ backgroundColor: person.color }} />
          <h3 className="min-w-0 flex-1 truncate text-kiosk-xl font-bold">{person.name}</h3>
          <span className="text-kiosk-base text-zinc-400">{openCount}</span>
          <IconButton
            label={`Add task for ${person.name}`}
            disabled={!canAdd}
            onClick={addTask}
            style={{ color: person.color }}
          >
            <Plus size={34} strokeWidth={2.5} />
          </IconButton>
        </>
      )}
    />
  );
}
