"use client";

import clsx from "clsx";
import { Check, Repeat } from "lucide-react";
import type { BoardTask, Person } from "@/lib/types";
import { useBoard } from "@/components/BoardProvider";
import { combine, dayKey, formatTime, parseDayKey } from "@/lib/dates";

function dueLabel(due: string, dueTime: string | null) {
  const today = dayKey(new Date());
  const time = dueTime ? ` ${formatTime(combine(due, dueTime))}` : "";
  if (due < today) return { text: "Overdue", cls: "bg-red-600/30 text-red-200 light:bg-red-100 light:text-red-800" };
  if (due === today) return { text: `Today${time}`, cls: "bg-amber-500/30 text-amber-100 light:bg-amber-100 light:text-amber-900" };
  return {
    text: parseDayKey(due).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) + time,
    cls: "bg-zinc-700 text-zinc-200",
  };
}

/** Complete or reopen a task, with an Undo toast (none for repeating tasks, which just move on). */
export function useTaskToggle() {
  const { setTaskDone, toast } = useBoard();
  return (task: BoardTask) => {
    const done = !task.completed;
    setTaskDone(task, done).then(
      () => {
        if (done && task.recurring) toast(`Done: ${task.title}. It will come back on its next date.`);
        else if (done) {
          toast(`Done: ${task.title}`, {
            action: { label: "Undo", run: () => void setTaskDone(task, false).catch(() => {}) },
          });
        }
      },
      () => {} // error toast already shown
    );
  };
}

/**
 * One task: a checkbox, the title, and its due date underneath.
 * Pass `owner` in a shared list to add a badge with the initial of whose task it is.
 */
export function TaskRow({
  task,
  color,
  owner,
  onToggle,
  onOpen,
}: {
  task: BoardTask;
  color: string;
  owner?: Person;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const saving = task.id.startsWith("temp-");
  const due = task.due && !task.completed ? dueLabel(task.due, task.dueTime) : null;

  return (
    <div className={clsx("flex items-center rounded-2xl bg-zinc-800/80", saving && "opacity-60")}>
      <button
        type="button"
        aria-label={task.completed ? "Mark not done" : "Mark done"}
        disabled={saving}
        onClick={onToggle}
        className="flex h-20 w-20 shrink-0 items-center justify-center"
      >
        <span
          className="flex h-11 w-11 items-center justify-center rounded-full border-[3px]"
          style={{ borderColor: color, backgroundColor: task.completed ? color : "transparent" }}
        >
          {task.completed && <Check size={28} strokeWidth={3.5} className="text-white" />}
        </span>
      </button>
      <button
        type="button"
        disabled={saving}
        onClick={onOpen}
        className="flex min-h-20 min-w-0 flex-1 items-center gap-3 pr-4 text-left"
      >
        <span className="flex min-w-0 flex-1 flex-col items-start gap-1 py-2">
          <span className="flex max-w-full items-center gap-2">
            <span className={clsx("min-w-0 truncate text-kiosk-lg", task.completed && "text-zinc-500 line-through")}>
              {task.title}
            </span>
            {task.recurring && !task.completed && (
              <Repeat size={24} aria-label="Repeats" className="shrink-0 text-zinc-400" />
            )}
          </span>
          {due && (
            <span className={clsx("whitespace-nowrap rounded-lg px-2.5 py-0.5 text-kiosk-sm", due.cls)}>{due.text}</span>
          )}
        </span>
        {owner && (
          <span
            aria-label={owner.name}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-kiosk-base font-bold text-white"
            style={{ backgroundColor: owner.color }}
          >
            {Array.from(owner.name.trim())[0]?.toUpperCase()}
          </span>
        )}
      </button>
    </div>
  );
}
