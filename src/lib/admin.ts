import crypto from "node:crypto";
import { cookies } from "next/headers";
import { readStore, type StoreData } from "@/lib/store";

export const ADMIN_COOKIE = "fc_admin";
export const ADMIN_COOKIE_MAX_AGE = 30 * 60; // seconds

export function hashPin(pin: string, secret: string) {
  return crypto.scryptSync(pin, secret, 32).toString("hex");
}

/** Cookie value proving the PIN was entered. Changes whenever the PIN does. */
export function adminToken(store: StoreData) {
  return crypto
    .createHmac("sha256", store.admin.secret)
    .update(store.admin.pinHash ?? "")
    .digest("hex");
}

export function pinMatches(pin: string, store: StoreData) {
  if (!store.admin.pinHash) return true;
  const a = Buffer.from(hashPin(pin, store.admin.secret), "hex");
  const b = Buffer.from(store.admin.pinHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Setup is open until a PIN is set; after that it needs the admin cookie. */
export async function isAdmin(): Promise<boolean> {
  const store = readStore();
  if (!store.admin.pinHash) return true;
  const value = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!value) return false;
  const a = Buffer.from(value);
  const b = Buffer.from(adminToken(store));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
