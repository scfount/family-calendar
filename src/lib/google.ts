import { google } from "googleapis";
import { readStore, updateStore } from "@/lib/store";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/tasks",
];

type OAuthClient = InstanceType<typeof google.auth.OAuth2>;

export function appUrl() {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function newOAuthClient(): OAuthClient {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${appUrl()}/api/google/callback`
  );
}

const g = globalThis as unknown as { __fcAuth?: { client: OAuthClient; refreshToken: string } };

/**
 * One OAuth client for the household account, built from the stored refresh
 * token. googleapis refreshes the short-lived access token on its own.
 */
export function getAuthClient(): OAuthClient | null {
  const stored = readStore().google;
  if (!stored) return null;
  if (g.__fcAuth?.refreshToken === stored.refreshToken) return g.__fcAuth.client;

  const client = newOAuthClient();
  client.setCredentials({ refresh_token: stored.refreshToken });
  client.on("tokens", (tokens) => {
    // Google occasionally rotates the refresh token; keep the newest one.
    if (tokens.refresh_token && tokens.refresh_token !== readStore().google?.refreshToken) {
      updateStore((s) => {
        if (s.google) s.google.refreshToken = tokens.refresh_token!;
      });
    }
  });
  g.__fcAuth = { client, refreshToken: stored.refreshToken };
  return client;
}

export class NotConnectedError extends Error {
  constructor() {
    super("Google is not connected. Open Setup to connect it.");
  }
}

export function calendarApi() {
  const auth = getAuthClient();
  if (!auth) throw new NotConnectedError();
  return google.calendar({ version: "v3", auth });
}

export function tasksApi() {
  const auth = getAuthClient();
  if (!auth) throw new NotConnectedError();
  return google.tasks({ version: "v1", auth });
}

/** HTTP status from a googleapis/gaxios error, if any. */
export function errorStatus(err: unknown): number | undefined {
  const e = err as { code?: unknown; status?: unknown; response?: { status?: unknown } };
  for (const v of [e?.response?.status, e?.status, e?.code]) {
    if (typeof v === "number") return v;
    if (typeof v === "string" && /^\d{3}$/.test(v)) return Number(v);
  }
  return undefined;
}

/** True when the stored grant is dead and the user must reconnect. */
export function isAuthError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  return /invalid_grant|unauthorized_client|invalid_client/i.test(msg) || errorStatus(err) === 401;
}

export function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}
