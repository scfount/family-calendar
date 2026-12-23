import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ColorPicker, SelectField, TextField } from "@/components/ui/Field";
import { shortId } from "@/lib/dates";
import { NEW_TASK_LIST, PALETTE, TODOIST_UNASSIGNED, type Person } from "@/lib/types";
import { patchById, Section, type SectionProps } from "./parts";

export function PeopleSection({ data, form, update }: SectionProps) {
  const { people } = form;
  const todoist = form.taskSource === "todoist";
  const setPeople = (next: Person[]) => update({ people: next });
  const patch = (id: string, change: Partial<Person>) => setPeople(patchById(people, id, change));

  /** Swap a person with the next one; this order is used on Home and Tasks. */
  const swapWithNext = (i: number) =>
    setPeople([...people.slice(0, i), people[i + 1], people[i], ...people.slice(i + 2)]);

  const addPerson = () =>
    setPeople([
      ...people,
      {
        id: shortId(),
        name: "",
        color: PALETTE[people.length % PALETTE.length],
        taskListId: !todoist && data.connected ? NEW_TASK_LIST : "",
        todoistAssignee: "",
      },
    ]);

  const taskListOptions = [
    { value: "", label: "Choose a list…" },
    ...data.taskLists.map((l) => ({ value: l.id, label: l.title })),
    { value: NEW_TASK_LIST, label: "+ Create a new list" },
  ];
  const project = data.todoist.projects.find((p) => p.id === form.todoistProjectId);
  const memberOptions = [
    { value: "", label: "Choose a member…" },
    ...(project?.members ?? []).map((m) => ({ value: m.id, label: m.name })),
    { value: TODOIST_UNASSIGNED, label: "Anyone (unassigned tasks)" },
  ];

  return (
    <Section
      title="Family members"
      hint={`${
        todoist
          ? "Each person's column shows the Todoist tasks assigned to them; pick one person for unassigned tasks."
          : "Each person gets their own Google Tasks list in the household account."
      } Use the arrows to set the order they appear in on Home and Tasks.`}
    >
      <div className="space-y-5">
        {people.map((p, i) => (
          <div key={p.id} className="space-y-4 rounded-2xl bg-zinc-800/60 p-5">
            <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-4">
              <TextField label="Name" value={p.name} onChange={(name) => patch(p.id, { name })} />
              {todoist ? (
                <SelectField
                  label="Todoist member"
                  value={p.todoistAssignee}
                  onChange={(todoistAssignee) => patch(p.id, { todoistAssignee })}
                  options={memberOptions}
                />
              ) : (
                <SelectField
                  label="Task list"
                  value={p.taskListId}
                  onChange={(taskListId) => patch(p.id, { taskListId })}
                  options={taskListOptions}
                />
              )}
              <Button
                variant="danger"
                className="min-h-24"
                aria-label={`Remove ${p.name}`}
                onClick={() => setPeople(people.filter((x) => x.id !== p.id))}
              >
                <Trash2 size={30} />
              </Button>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <ColorPicker value={p.color} onChange={(color) => patch(p.id, { color })} />
              </div>
              <Button aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => swapWithNext(i - 1)}>
                <ChevronUp size={32} />
              </Button>
              <Button
                aria-label={`Move ${p.name} down`}
                disabled={i === people.length - 1}
                onClick={() => swapWithNext(i)}
              >
                <ChevronDown size={32} />
              </Button>
            </div>
          </div>
        ))}
        <Button onClick={addPerson}>
          <Plus size={30} /> Add person
        </Button>
        <p className="text-kiosk-base text-zinc-400">
          Removing a person here only hides their column; their tasks stay in {todoist ? "Todoist" : "Google Tasks"}.
        </p>
      </div>
    </Section>
  );
}
