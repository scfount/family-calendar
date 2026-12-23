import { google } from "googleapis";
import { errorMessage, errorStatus, httpError } from "@/lib/errors";
import { readStore, updateStore } from "@/lib/store";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/tasks",
];

/** Ties the OAuth callback to the browser that started the flow. */
export const OAUTH_STATE_COOKIE = "fc_oauth_state";

export const GOOGLE_EXPIRED = "Google access expired or was revoked. Reconnect Google in Setup.";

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

function requireAuth() {
  const auth = getAuthClient();
  if (!auth) throw httpError("Google is not connected. Open Setup to connect it.", 409);
  return auth;
}

export function calendarApi() {
  return google.calendar({ version: "v3", auth: requireAuth() });
}

export function tasksApi() {
  return google.tasks({ version: "v1", auth: requireAuth() });
}

/** True when the stored grant is dead and the user must reconnect. */
export function isAuthError(err: unknown) {
  return /invalid_grant|unauthorized_client|invalid_client/i.test(errorMessage(err)) || errorStatus(err) === 401;
}
