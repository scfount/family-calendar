"use client";

import clsx from "clsx";
import { Check, ChevronDown, ChevronUp, Delete, Lock, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useBoard } from "@/components/BoardProvider";
import { Button } from "@/components/ui/Button";
import { ColorPicker, FieldLabel, Segmented, SelectField, TextField } from "@/components/ui/Field";
import { shortId } from "@/lib/dates";
import {
  DEFAULT_PREFS,
  PALETTE,
  TODOIST_UNASSIGNED,
  type CalendarConfig,
  type Person,
  type Prefs,
  type TaskSource,
} from "@/lib/types";
import type { SetupData } from "@/app/api/setup/route";

type Locked = { locked: true; hasPin: boolean; configured: boolean; connected: boolean; email: string | null };

async function call(path: string, method: string, body?: unknown) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data;
}

function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <section className="rounded-3xl bg-zinc-900 p-6 ring-1 ring-zinc-800">
      <h2 className="text-kiosk-xl font-bold">{title}</h2>
      {hint && <p className="mt-1 text-kiosk-base text-zinc-400">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function PinPad({ onSubmit, error }: { onSubmit: (pin: string) => void; error: string | null }) {
  const [pin, setPin] = useState("");
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "ok"];
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 pt-10">
      <Lock size={48} className="text-zinc-400" />
      <h1 className="text-kiosk-2xl font-bold">Enter admin PIN</h1>
      <div className="flex h-16 items-center gap-4">
        {Array.from({ length: Math.max(4, pin.length) }, (_, i) => (
          <span key={i} className={clsx("h-6 w-6 rounded-full", i < pin.length ? "bg-highlight" : "bg-zinc-700")} />
        ))}
      </div>
      {error && <p className="text-kiosk-lg text-red-400 light:text-red-700">{error}</p>}
      <div className="grid w-full grid-cols-3 gap-3">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              if (k === "del") setPin((p) => p.slice(0, -1));
              else if (k === "ok") {
                onSubmit(pin);
                setPin("");
              } else if (pin.length < 8) setPin((p) => p + k);
            }}
            className={clsx(
              "flex h-24 items-center justify-center rounded-2xl text-kiosk-2xl font-semibold",
              k === "ok" ? "bg-blue-600 text-white" : "bg-zinc-800 active:bg-zinc-700"
            )}
          >
            {k === "del" ? <Delete size={36} /> : k === "ok" ? <Check size={40} /> : k}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SetupPage() {
  const board = useBoard();
  const [data, setData] = useState<SetupData | Locked | null>(null);
  const [calendars, setCalendars] = useState<CalendarConfig[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [prefs, setPrefs] = useState<Prefs>({ ...DEFAULT_PREFS });
  const [taskSource, setTaskSource] = useState<TaskSource>("google");
  const [todoistProjectId, setTodoistProjectId] = useState("");
  const [todoistToken, setTodoistToken] = useState("");
  const [newPin, setNewPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const d = (await call("/api/setup", "GET")) as SetupData | Locked;
    setData(d);
    if (!d.locked) {
      // Merge Google's calendar list with saved choices (saved wins for color/enabled).
      setCalendars(
        d.googleCalendars.map((g) => {
          const saved = d.calendars.find((c) => c.id === g.id);
          return {
            id: g.id,
            name: g.name,
            color: saved?.color ?? g.color,
            enabled: saved?.enabled ?? false,
            writable: g.writable,
          };
        })
      );
      setPeople(d.people);
      setPrefs(d.prefs);
      setTaskSource(d.taskSource);
      setTodoistProjectId(d.todoistProjectId);
    }
  }, []);

  useEffect(() => {
    const err = new URLSearchParams(window.location.search).get("error");
    if (err) setError(err);
    load().catch((e) => setError(String(e.message ?? e)));
  }, [load]);

  if (!data) return <div className="p-10 text-kiosk-xl text-zinc-500">Loading…</div>;

  if (data.locked) {
    return (
      <PinPad
        error={pinError}
        onSubmit={async (pin) => {
          try {
            await call("/api/setup/unlock", "POST", { pin });
            setPinError(null);
            await load();
          } catch (e) {
            setPinError(e instanceof Error ? e.message : String(e));
          }
        }}
      />
    );
  }

  const taskListOptions = [
    { value: "", label: "Choose a list…" },
    ...data.taskLists.map((l) => ({ value: l.id, label: l.title })),
    { value: "__new__", label: "+ Create a new list" },
  ];

  const todoistProject = data.todoist.projects.find((p) => p.id === todoistProjectId);
  const todoistMemberOptions = [
    { value: "", label: "Choose a member…" },
    ...(todoistProject?.members ?? []).map((m) => ({ value: m.id, label: m.name })),
    { value: TODOIST_UNASSIGNED, label: "Anyone (unassigned tasks)" },
  ];
  const showPeople = taskSource === "todoist" || data.connected;

  /** Swap a person with their neighbor; this order is used on Home and Tasks. */
  const movePerson = (index: number, dir: -1 | 1) =>
    setPeople((ps) => {
      const to = index + dir;
      if (to < 0 || to >= ps.length) return ps;
      const next = [...ps];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });

  const updatePerson = (id: string, patch: Partial<Person>) =>
    setPeople((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await call("/api/setup", "PUT", { calendars, people, prefs, taskSource, todoistProjectId });
      await load();
      await board.refresh();
      board.toast("Settings saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="no-scrollbar h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-6 p-6 pb-[45vh]">
        <div className="flex items-center justify-between">
          <h1 className="text-kiosk-2xl font-bold">Setup</h1>
          {data.hasPin && (
            <Button
              onClick={async () => {
                await call("/api/setup/unlock", "DELETE");
                await load();
              }}
            >
              <Lock size={28} /> Lock
            </Button>
          )}
        </div>

        {error && <div className="rounded-2xl bg-red-700/80 p-5 text-kiosk-lg text-white">{error}</div>}

        <Section
          title="Google account"
          hint="One household Google account provides the calendars (and the task lists, if you use Google Tasks)."
        >
          {!data.configured ? (
            <p className="text-kiosk-lg text-amber-300 light:text-amber-800">
              GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are missing from .env. See the README.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex-1 text-kiosk-lg">
                {data.connected ? <>Connected as <strong>{data.email ?? "unknown"}</strong></> : "Not connected"}
              </span>
              <a
                href="/api/google/auth"
                className="flex min-h-16 items-center rounded-2xl bg-blue-600 px-6 text-kiosk-lg font-semibold text-white"
              >
                {data.connected ? "Reconnect" : "Connect Google"}
              </a>
              {data.connected && (
                <Button
                  variant="danger"
                  onClick={async () => {
                    await call("/api/setup/disconnect", "POST");
                    await load();
                    await board.refresh();
                  }}
                >
                  Disconnect
                </Button>
              )}
            </div>
          )}
          {data.googleError && <p className="mt-4 text-kiosk-lg text-amber-300 light:text-amber-800">{data.googleError}</p>}
          {!data.connected && data.configured && (
            <p className="mt-4 text-kiosk-base text-zinc-400">
              Google only allows sign-in from localhost. Do this step in a browser on the machine running the app,
              or through an SSH tunnel to port 3000.
            </p>
          )}
        </Section>

        {data.connected && (
          <Section title="Calendars" hint="Choose which calendars to show and their colors.">
            <div className="space-y-4">
              {calendars.length === 0 && <p className="text-kiosk-lg text-zinc-500">No calendars found.</p>}
              {calendars.map((c) => (
                <div key={c.id} className="rounded-2xl bg-zinc-800/60 p-4">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendars((cs) => cs.map((x) => (x.id === c.id ? { ...x, enabled: !x.enabled } : x)))
                    }
                    className="flex min-h-16 w-full items-center gap-4 text-left"
                  >
                    <span
                      className={clsx(
                        "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[3px]",
                        c.enabled ? "border-transparent" : "border-zinc-500"
                      )}
                      style={c.enabled ? { backgroundColor: c.color } : undefined}
                    >
                      {c.enabled && <Check size={30} strokeWidth={3} className="text-white" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-kiosk-lg">{c.name}</span>
                    {!c.writable && <span className="text-kiosk-sm text-zinc-400">read-only</span>}
                  </button>
                  {c.enabled && (
                    <div className="mt-3 pl-16">
                      <ColorPicker
                        value={c.color}
                        colors={PALETTE}
                        onChange={(color) => setCalendars((cs) => cs.map((x) => (x.id === c.id ? { ...x, color } : x)))}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        <Section
          title="Tasks"
          hint="Where the to-do lists come from. Changes apply when you save; each source keeps its own settings."
        >
          <div className="space-y-6">
            <Segmented
              value={taskSource}
              onChange={setTaskSource}
              options={[
                { value: "google", label: "Google Tasks" },
                { value: "todoist", label: "Todoist" },
              ]}
            />
            {taskSource === "google" && !data.connected && (
              <p className="text-kiosk-lg text-amber-300 light:text-amber-800">Connect Google above to use Google Tasks.</p>
            )}
            {taskSource === "todoist" && (
              <>
                {data.todoist.connected ? (
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="flex-1 text-kiosk-lg">
                      {data.todoist.user ? (
                        <>
                          Connected as <strong>{data.todoist.user}</strong>
                        </>
                      ) : (
                        "Token saved"
                      )}
                    </span>
                    <Button
                      variant="danger"
                      onClick={async () => {
                        await call("/api/setup/todoist", "DELETE");
                        await load();
                        await board.refresh();
                      }}
                    >
                      Remove token
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-[1fr_auto] items-end gap-4">
                    <TextField label="Todoist API token" value={todoistToken} onChange={setTodoistToken} />
                    <Button
                      size="lg"
                      variant="primary"
                      disabled={!todoistToken.trim()}
                      onClick={async () => {
                        try {
                          await call("/api/setup/todoist", "PUT", { token: todoistToken });
                          setTodoistToken("");
                          await load();
                        } catch (e) {
                          setError(e instanceof Error ? e.message : String(e));
                        }
                      }}
                    >
                      Connect
                    </Button>
                  </div>
                )}
                {!data.todoist.connected && (
                  <p className="text-kiosk-base text-zinc-400">
                    Find it in Todoist under Settings → Integrations → Developer.
                  </p>
                )}
                {data.todoist.error && <p className="text-kiosk-lg text-amber-300 light:text-amber-800">{data.todoist.error}</p>}
                {data.todoist.connected && data.todoist.projects.length > 0 && (
                  <SelectField
                    label="Project"
                    value={todoistProjectId}
                    onChange={setTodoistProjectId}
                    options={[
                      { value: "", label: "Choose a project…" },
                      ...data.todoist.projects.map((p) => ({
                        value: p.id,
                        label: p.shared ? `${p.name} (shared, ${p.members.length} members)` : p.name,
                      })),
                    ]}
                  />
                )}
                {todoistProject && !todoistProject.shared && (
                  <p className="text-kiosk-base text-amber-300 light:text-amber-800">
                    This project isn&apos;t shared yet, so Todoist can&apos;t assign its tasks and they all show in the
                    unassigned column. Share it with your family in the Todoist app, then reopen Setup.
                  </p>
                )}
              </>
            )}
          </div>
        </Section>

        {showPeople && (
          <Section
            title="Family members"
            hint={
              taskSource === "todoist"
                ? "Each person's column shows the Todoist tasks assigned to them; pick one person for unassigned tasks. Use the arrows to set the order they appear in on Home and Tasks."
                : "Each person gets their own Google Tasks list in the household account. Use the arrows to set the order they appear in on Home and Tasks."
            }
          >
            <div className="space-y-5">
              {people.map((p, i) => (
                <div key={p.id} className="space-y-4 rounded-2xl bg-zinc-800/60 p-5">
                  <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-4">
                    <TextField label="Name" value={p.name} onChange={(name) => updatePerson(p.id, { name })} />
                    {taskSource === "todoist" ? (
                      <SelectField
                        label="Todoist member"
                        value={p.todoistAssignee}
                        onChange={(todoistAssignee) => updatePerson(p.id, { todoistAssignee })}
                        options={todoistMemberOptions}
                      />
                    ) : (
                      <SelectField
                        label="Task list"
                        value={p.taskListId}
                        onChange={(taskListId) => updatePerson(p.id, { taskListId })}
                        options={taskListOptions}
                      />
                    )}
                    <Button
                      variant="danger"
                      className="min-h-24"
                      aria-label={`Remove ${p.name}`}
                      onClick={() => setPeople((ps) => ps.filter((x) => x.id !== p.id))}
                    >
                      <Trash2 size={30} />
                    </Button>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex-1">
                      <ColorPicker value={p.color} colors={PALETTE} onChange={(color) => updatePerson(p.id, { color })} />
                    </div>
                    <Button aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => movePerson(i, -1)}>
                      <ChevronUp size={32} />
                    </Button>
                    <Button
                      aria-label={`Move ${p.name} down`}
                      disabled={i === people.length - 1}
                      onClick={() => movePerson(i, 1)}
                    >
                      <ChevronDown size={32} />
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                onClick={() =>
                  setPeople((ps) => [
                    ...ps,
                    {
                      id: shortId(),
                      name: "",
                      color: PALETTE[ps.length % PALETTE.length],
                      taskListId: taskSource === "google" && data.connected ? "__new__" : "",
                      todoistAssignee: "",
                    },
                  ])
                }
              >
                <Plus size={30} /> Add person
              </Button>
              <p className="text-kiosk-base text-zinc-400">
                Removing a person here only hides their column; their tasks stay in{" "}
                {taskSource === "todoist" ? "Todoist" : "Google Tasks"}.
              </p>
            </div>
          </Section>
        )}

        <Section title="Display">
          <div className="space-y-6">
            <div>
              <FieldLabel>Theme</FieldLabel>
              <Segmented
                value={prefs.theme}
                onChange={(theme) => setPrefs((p) => ({ ...p, theme }))}
                options={[
                  { value: "dark", label: "Dark" },
                  { value: "light", label: "Light" },
                ]}
              />
            </div>
            <div>
              <FieldLabel>On-screen keyboard</FieldLabel>
              <Segmented
                value={prefs.onScreenKeyboard ? "on" : "off"}
                onChange={(v) => setPrefs((p) => ({ ...p, onScreenKeyboard: v === "on" }))}
                options={[
                  { value: "on", label: "On (touchscreen)" },
                  { value: "off", label: "Off" },
                ]}
              />
            </div>
          </div>
        </Section>

        <div className="sticky bottom-4 z-10">
          <Button size="lg" variant="primary" className="w-full shadow-2xl" disabled={saving} onClick={save}>
            {saving ? "Saving…" : "Save settings"}
          </Button>
        </div>

        <Section
          title="Admin PIN"
          hint={
            data.hasPin
              ? "Setup is protected by a PIN. Enter a new one to change it, or clear it to remove protection."
              : "Set a 4–8 digit PIN so only grown-ups can change these settings."
          }
        >
          <div className="grid grid-cols-[1fr_auto_auto] items-end gap-4">
            <TextField label="New PIN" value={newPin} onChange={setNewPin} numeric />
            <Button
              size="lg"
              variant="primary"
              disabled={!/^\d{4,8}$/.test(newPin)}
              onClick={async () => {
                try {
                  await call("/api/setup/pin", "POST", { pin: newPin });
                  setNewPin("");
                  board.toast("PIN saved");
                  await load();
                } catch (e) {
                  setError(e instanceof Error ? e.message : String(e));
                }
              }}
            >
              Set PIN
            </Button>
            {data.hasPin && (
              <Button
                size="lg"
                variant="danger"
                onClick={async () => {
                  await call("/api/setup/pin", "POST", { pin: "" });
                  board.toast("PIN removed");
                  await load();
                }}
              >
                Remove
              </Button>
            )}
          </div>
        </Section>
      </div>
    </div>
  );
}
