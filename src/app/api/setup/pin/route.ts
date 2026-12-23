import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  ADMIN_COOKIE_MAX_AGE,
  adminToken,
  hashPin,
  isAdmin,
} from "@/lib/admin";
import { handle, jsonError, readJson } from "@/lib/http";
import { updateStore } from "@/lib/store";

/** Set, change (pin) or remove (pin: "") the admin PIN. */
export async function POST(req: Request) {
  return handle(async () => {
    if (!(await isAdmin())) return jsonError("Enter the admin PIN first", 403);
    const { pin } = await readJson<{ pin: string }>(req);
    const value = String(pin ?? "");
    if (value && !/^\d{4,8}$/.test(value)) return jsonError("PIN must be 4-8 digits", 400);
    const store = updateStore((s) => {
      s.admin.pinHash = value ? hashPin(value, s.admin.secret) : null;
    });
    // Keep this browser unlocked under the new PIN.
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
