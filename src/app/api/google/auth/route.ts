import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { GOOGLE_SCOPES, googleConfigured, newOAuthClient, OAUTH_STATE_COOKIE } from "@/lib/google";

/** Starts the one-time "Connect Google" flow for the household account. */
export async function GET() {
  if (!googleConfigured()) {
    return new NextResponse("GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are not set in .env", {
      status: 500,
    });
  }
  const state = crypto.randomBytes(16).toString("hex");
  const url = newOAuthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent", // always issue a refresh token
    include_granted_scopes: true,
    scope: GOOGLE_SCOPES,
    state,
  });
  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
