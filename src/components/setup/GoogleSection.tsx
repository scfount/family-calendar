import { buttonClass } from "@/components/ui/Button";
import { api } from "@/lib/api";
import type { SetupData } from "@/lib/types";
import { ConfirmButton, Notice, Section, type RunAction } from "./parts";

export function GoogleSection({ data, run }: { data: SetupData; run: RunAction }) {
  return (
    <Section
      title="Google account"
      hint="One household Google account provides the calendars (and the task lists, if you use Google Tasks)."
    >
      {!data.configured ? (
        <Notice>GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are missing from .env. See the README.</Notice>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex-1 text-kiosk-lg">
            {data.connected ? <>Connected as <strong>{data.email ?? "unknown"}</strong></> : "Not connected"}
          </span>
          <a href="/api/google/auth" className={buttonClass({ variant: "primary" })}>
            {data.connected ? "Reconnect" : "Connect Google"}
          </a>
          {data.connected && (
            <ConfirmButton
              label="Disconnect"
              title="Disconnect Google?"
              message={`The calendar${data.taskSource === "google" ? " and tasks" : ""} will be empty until someone signs in to Google again. Nothing is deleted from Google.`}
              confirmLabel="Disconnect"
              onConfirm={() => run(() => api("/api/setup/disconnect", "POST"))}
            />
          )}
        </div>
      )}
      {data.googleError && <Notice className="mt-4">{data.googleError}</Notice>}
      {!data.connected && data.configured && (
        <p className="mt-4 text-kiosk-base text-zinc-400">
          Google only allows sign-in from localhost. Do this step in a browser on the machine running the app, or
          through an SSH tunnel to port 3000.
        </p>
      )}
    </Section>
  );
}
