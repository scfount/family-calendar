"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { BoardTask, Person } from "@/lib/types";
import { useBoard } from "@/components/BoardProvider";
import { ConfirmModal, Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { FieldLabel, Segmented, TextField } from "@/components/ui/Field";
import { DatePicker } from "@/components/ui/DatePicker";
import { addDays, dayKey } from "@/lib/dates";
import { canHoldTasks } from "@/lib/taskView";

type DueChoice = "none" | "today" | "tomorrow" | "pick";

function choiceFor(due: string | null): DueChoice {
  if (!due) return "none";
  if (due === dayKey(new Date())) return "today";
  if (due === dayKey(addDays(new Date(), 1))) return "tomorrow";
  return "pick";
}

/**
 * Add a task, or edit/delete an existing one. A new task gets a Who picker,
 * starting on `person` when given; an existing task keeps its owner.
 */
export function TaskFormModal({
  person,
  task,
  onClose,
}: {
  person?: Person;
  task?: BoardTask;
  onClose: () => void;
}) {
  const { state, addTask, updateTask, deleteTask, toast } = useBoard();
  const people = state?.people ?? [];
  const eligible = people.filter((p) => canHoldTasks(p, state?.taskSource));
  const [whoId, setWhoId] = useState(task?.personId ?? person?.id ?? eligible[0]?.id ?? "");
  const who = people.find((p) => p.id === whoId);
  const [title, setTitle] = useState(task?.title ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [choice, setChoice] = useState<DueChoice>(choiceFor(task?.due ?? null));
  const [picked, setPicked] = useState(task?.due ?? dayKey(addDays(new Date(), 2)));
  const [confirming, setConfirming] = useState(false);

  const due =
    choice === "none"
      ? null
      : choice === "today"
        ? dayKey(new Date())
        : choice === "tomorrow"
          ? dayKey(addDays(new Date(), 1))
          : picked;

  const save = () => {
    if (!title.trim()) return toast("Add a title", { tone: "error" });
    if (!task && !who) return toast("Pick who it's for", { tone: "error" });
    onClose();
    // Only send the due date when it changed: rewriting it would drop a
    // Todoist task's time of day and its repeat rule.
    const op = task
      ? updateTask(task, {
          title: title.trim(),
          notes: notes.trim() || null,
          ...(due !== task.due ? { due } : {}),
        })
      : addTask(whoId, title.trim(), due);
    op.catch(() => {}); // error toast already shown
  };

  if (confirming && task) {
    return (
      <ConfirmModal
        title="Delete task?"
        message={<><strong className="text-zinc-100">{task.title}</strong> will be removed from {state?.taskSource === "todoist" ? "Todoist" : "Google Tasks"}.</>}
        confirmLabel="Delete"
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          onClose();
          deleteTask(task).catch(() => {});
        }}
      />
    );
  }

  return (
    <Modal
      title={
        <span className="flex items-center gap-4">
          {who && <span className="h-6 w-6 rounded-full" style={{ backgroundColor: who.color }} />}
          {task ? "Edit task" : "New task"}
        </span>
      }
      onClose={onClose}
      footer={
        <>
          {task && (
            <Button size="lg" variant="danger" onClick={() => setConfirming(true)}>
              <Trash2 size={30} />
            </Button>
          )}
          <Button size="lg" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button size="lg" variant="primary" className="flex-1" onClick={save}>
            {task ? "Save" : "Add"}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <TextField label="Task" value={title} onChange={setTitle} onEnter={task ? undefined : save} autoFocus={!task} />
        {!task && (
          <div>
            <FieldLabel>Who</FieldLabel>
            <Segmented value={whoId} onChange={setWhoId} options={eligible.map((p) => ({ value: p.id, label: p.name }))} />
          </div>
        )}
        <div>
          <FieldLabel>Due</FieldLabel>
          <Segmented
            value={choice}
            onChange={setChoice}
            options={[
              { value: "none", label: "None" },
              { value: "today", label: "Today" },
              { value: "tomorrow", label: "Tomorrow" },
              { value: "pick", label: "Pick…" },
            ]}
          />
        </div>
        {choice === "pick" && (
          <DatePicker value={picked} onChange={setPicked} />
        )}
        {task && <TextField label="Notes" value={notes} onChange={setNotes} multiline />}
      </div>
    </Modal>
  );
}
