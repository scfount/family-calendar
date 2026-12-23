import { NextResponse, type NextRequest } from "next/server";
import { appUrl, errorMessage, newOAuthClient } from "@/lib/google";
import { updateStore } from "@/lib/store";
import { resetCache, syncCalendars, syncTasks } from "@/lib/sync";

const STATE_COOKIE = "fc_oauth_state";

function emailFromIdToken(idToken: string | null | undefined): string | null {
  if (!idToken) return null;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const setup = (error?: string) =>
    NextResponse.redirect(`${appUrl()}/setup${error ? `?error=${encodeURIComponent(error)}` : ""}`);

  const params = req.nextUrl.searchParams;
  if (params.get("error")) return setup(`Google said: ${params.get("error")}`);
  const expected = req.cookies.get(STATE_COOKIE)?.value;
  if (!expected || expected !== params.get("state")) {
    return setup("Sign-in expired or came from somewhere else. Try Connect Google again.");
  }
  const code = params.get("code");
  if (!code) return setup("Google did not return a code.");

  try {
    const { tokens } = await newOAuthClient().getToken(code);
    if (!tokens.refresh_token) {
      return setup("Google did not return a refresh token. Remove the app's access in your Google account and try again.");
    }
    const email = emailFromIdToken(tokens.id_token);
    updateStore((s) => {
      // A different account means the old calendar and list ids are meaningless.
      if (s.google?.email && email && s.google.email !== email) {
        s.calendars = [];
        s.people = s.people.map((p) => ({ ...p, taskListId: "" }));
      }
      s.google = { refreshToken: tokens.refresh_token!, email };
    });
    resetCache();
    void syncCalendars();
    void syncTasks();
  } catch (err) {
    return setup(`Could not finish connecting: ${errorMessage(err)}`);
  }

  const res = setup();
  res.cookies.delete(STATE_COOKIE);
  return res;
}
