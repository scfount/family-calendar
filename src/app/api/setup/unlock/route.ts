import { NextResponse } from "next/server";
import { ADMIN_COOKIE, ADMIN_COOKIE_MAX_AGE, adminToken, pinMatches } from "@/lib/admin";
import { jsonError, readJson, handle } from "@/lib/http";
import { readStore } from "@/lib/store";

export async function POST(req: Request) {
  return handle(async () => {
    const { pin } = await readJson<{ pin: string }>(req);
    const store = readStore();
    if (!pinMatches(String(pin ?? ""), store)) return jsonError("Wrong PIN", 403);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(ADMIN_COOKIE, adminToken(store), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: ADMIN_COOKIE_MAX_AGE,
    });
    return res;
  });
}

/** Lock setup again. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_COOKIE);
  return res;
}
