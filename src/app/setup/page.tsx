"use client";

import { useCallback, useEffect, useState } from "react";
import { useBoard } from "@/components/BoardProvider";
import { CalendarsSection } from "@/components/setup/CalendarsSection";
import { DisplaySection } from "@/components/setup/DisplaySection";
import { GoogleSection } from "@/components/setup/GoogleSection";
import type { RunAction } from "@/components/setup/parts";
import { PeopleSection } from "@/components/setup/PeopleSection";
import { TasksSection } from "@/components/setup/TasksSection";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import type { SetupData, SetupForm } from "@/lib/types";

export default function SetupPage() {
  const board = useBoard();
  const [data, setData] = useState<SetupData | null>(null);
  const [form, setForm] = useState<SetupForm | null>(null);
  /** Shown at the top: a failed Google sign-in (from the URL) or a failed load. */
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const d = await api<SetupData>("/api/setup");
    setData(d);
    const { calendars, people, prefs, taskSource, todoistProjectId } = d;
    setForm({ calendars, people, prefs, taskSource, todoistProjectId });
  }, []);

  useEffect(() => {
    setError(new URLSearchParams(window.location.search).get("error"));
    load().catch((e) => setError(errorMessage(e)));
  }, [load]);

  const run: RunAction = async (action, successMessage) => {
    try {
      await action();
      await load();
      await board.refresh();
      if (successMessage) board.toast(successMessage);
    } catch (e) {
      board.toast(errorMessage(e), { tone: "error" });
    }
  };

  if (!data || !form) {
    return <div className="p-10 text-kiosk-xl text-zinc-500">{error ? `Can't load Setup: ${error}` : "Loading…"}</div>;
  }

  const save = async () => {
    setSaving(true);
    setError(null);
    await run(() => api("/api/setup", "PUT", form), "Settings saved");
    setSaving(false);
  };

  const section = {
    data,
    form,
    update: (patch: Partial<SetupForm>) => setForm((f) => f && { ...f, ...patch }),
  };

  return (
    <div className="no-scrollbar h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-6 p-6 pb-[45vh]">
        <h1 className="text-kiosk-2xl font-bold">Setup</h1>

        {error && <div className="rounded-2xl bg-red-700/80 p-5 text-kiosk-lg text-white">{error}</div>}

        <GoogleSection data={data} run={run} />
        {data.connected && <CalendarsSection {...section} />}
        <TasksSection {...section} run={run} />
        {(form.taskSource === "todoist" || data.connected) && <PeopleSection {...section} />}
        <DisplaySection {...section} />

        <div className="sticky bottom-4 z-10">
          <Button size="lg" variant="primary" className="w-full shadow-2xl" disabled={saving} onClick={save}>
            {saving ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </div>
    </div>
  );
}
