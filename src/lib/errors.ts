// Error helpers shared by the server and the client.

export function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

/** An error that `handle` (lib/http) turns into a JSON response with this status. */
export function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

/** HTTP status from a googleapis/gaxios error or an httpError, if any. */
export function errorStatus(err: unknown): number | undefined {
  const e = err as { code?: unknown; status?: unknown; response?: { status?: unknown } };
  for (const v of [e?.response?.status, e?.status, e?.code]) {
    if (typeof v === "number") return v;
    if (typeof v === "string" && /^\d{3}$/.test(v)) return Number(v);
  }
  return undefined;
}
