"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Segmented, SelectField, TextField } from "@/components/ui/Field";
import { api } from "@/lib/api";
import type { TodoistProjectOption } from "@/lib/types";
import { ConfirmButton, Notice, Section, type RunAction, type SectionProps } from "./parts";

export function TasksSection({ data, form, update, run }: SectionProps & { run: RunAction }) {
  return (
    <Section
      title="Tasks"
      hint="Where the to-do lists come from. Changes apply when you save; each source keeps its own settings."
    >
      <div className="space-y-6">
        <Segmented
          value={form.taskSource}
          onChange={(taskSource) => update({ taskSource })}
          options={[
            { value: "google", label: "Google Tasks" },
            { value: "todoist", label: "Todoist" },
          ]}
        />
        {form.taskSource === "google" && !data.connected && (
          <Notice>Connect Google above to use Google Tasks.</Notice>
        )}
        {form.taskSource === "todoist" && (
          <>
            {data.todoist.connected ? (
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex-1 text-kiosk-lg">
                  {data.todoist.user ? <>Connected as <strong>{data.todoist.user}</strong></> : "Token saved"}
                </span>
                <ConfirmButton
                  label="Remove token"
                  title="Remove Todoist token?"
                  message="Todoist tasks won't show until someone enters a token again. Nothing is deleted from Todoist."
                  confirmLabel="Remove"
                  onConfirm={() => run(() => api("/api/setup/todoist", "DELETE"))}
                />
              </div>
            ) : (
              <TodoistTokenForm run={run} />
            )}
            {data.todoist.error && <Notice>{data.todoist.error}</Notice>}
            {data.todoist.projects.length > 0 && (
              <TodoistProjectPicker
                projects={data.todoist.projects}
                value={form.todoistProjectId}
                onChange={(todoistProjectId) => update({ todoistProjectId })}
              />
            )}
          </>
        )}
      </div>
    </Section>
  );
}

function TodoistTokenForm({ run }: { run: RunAction }) {
  const [token, setToken] = useState("");
  return (
    <>
      <div className="grid grid-cols-[1fr_auto] items-end gap-4">
        <TextField label="Todoist API token" value={token} onChange={setToken} />
        <Button
          size="lg"
          variant="primary"
          disabled={!token.trim()}
          onClick={() => run(() => api("/api/setup/todoist", "PUT", { token }))}
        >
          Connect
        </Button>
      </div>
      <p className="text-kiosk-base text-zinc-400">Find it in Todoist under Settings → Integrations → Developer.</p>
    </>
  );
}

function TodoistProjectPicker({
  projects,
  value,
  onChange,
}: {
  projects: TodoistProjectOption[];
  value: string;
  onChange: (id: string) => void;
}) {
  const selected = projects.find((p) => p.id === value);
  return (
    <>
      <SelectField
        label="Project"
        value={value}
        onChange={onChange}
        options={[
          { value: "", label: "Choose a project…" },
          ...projects.map((p) => ({
            value: p.id,
            label: p.shared ? `${p.name} (shared, ${p.members.length} members)` : p.name,
          })),
        ]}
      />
      {selected && !selected.shared && (
        <Notice>
          This project isn&apos;t shared yet, so Todoist can&apos;t assign its tasks and they all show in the unassigned
          column. Share it with your family in the Todoist app, then reopen Setup.
        </Notice>
      )}
    </>
  );
}
