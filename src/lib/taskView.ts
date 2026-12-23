import { sameDay } from "@/lib/dates";
import type { BoardTask, Person, TaskSource } from "@/lib/types";

/** Whether tasks can be added for this person with the current task source. */
export function canHoldTasks(person: Person, source: TaskSource | undefined) {
  return Boolean(source === "todoist" ? person.todoistAssignee : person.taskListId);
}

/** Earliest due first (dates are YYYY-MM-DD, so overdue sorts first); timed before untimed on a day; no date last. */
function compareDue(a: BoardTask, b: BoardTask) {
  if (a.due !== b.due) {
    if (!a.due) return 1;
    if (!b.due) return -1;
    return a.due < b.due ? -1 : 1;
  }
  if (a.dueTime !== b.dueTime) {
    if (!a.dueTime) return 1;
    if (!b.dueTime) return -1;
    return a.dueTime < b.dueTime ? -1 : 1;
  }
  return 0;
}

/** What a list shows: open tasks, soonest due first (ties keep their order), plus the ones completed today. */
export function splitVisible(tasks: BoardTask[]) {
  const now = new Date();
  return {
    open: tasks.filter((t) => !t.completed).sort(compareDue),
    doneToday: tasks.filter((t) => t.completed && t.completedAt && sameDay(new Date(t.completedAt), now)),
  };
}
