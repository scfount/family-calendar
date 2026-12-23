# Operating notes for Claude Code in this repo

Wall-mounted touchscreen kiosk (Raspberry Pi + Chromium kiosk). Google
Calendar API + Google Tasks API are the source of truth; there is no
database. Independent of the older `skylight-clone` repo -- don't import
from or depend on it.

## Architecture

- `src/lib/store.ts` -- the only persistent state (`$DATA_DIR/store.json`):
  Google refresh token, chosen calendars, people <-> task lists, prefs,
  admin PIN hash. Always write through `updateStore` (atomic rename).
- `src/lib/sync.ts` -- in-memory cache + poller (calendars 2 min via
  syncToken, tasks 45 s). API writes go to Google first, then patch the cache.
- Module state shared between route handlers and `instrumentation.ts` must
  live on `globalThis` (Next bundles them separately).
- The client gets everything from `GET /api/state` (polled every 30 s) via
  `BoardProvider`; mutations go through its helpers (optimistic updates).
- All-day dates are `YYYY-MM-DD` strings; parse with `parseDayKey`, never
  `new Date("YYYY-MM-DD")` (that's UTC midnight -- the wrong day).

## Touch UI rules

- Use the kiosk type scale only: `text-kiosk-sm/base/lg/xl/2xl`
  (16/18/24/32/40px).
- Tap targets >= 64px (`min-h-16`/`h-16`); form fields and modal action
  buttons 96px (`h-24`, `Button size="lg"`).
- Text inputs go through `TextField` (`src/components/ui/Field.tsx`) so they
  drive the built-in on-screen keyboard (`inputMode="none"`). Never a bare
  `<input>`; never rely on the system keyboard.
- No native date/time inputs (they expect typing): use `DatePicker` and
  `TimeSelect`.
- Modals go through `src/components/ui/Modal.tsx`.

## Checks

Node isn't installed on the dev host; run tools in Docker:

    docker run --rm -u $(id -u):$(id -g) -e HOME=/tmp -v "$PWD":/app -w /app \
      node:20-bookworm-slim sh -c 'npx tsc --noEmit && npx eslint .'

Rebuild the running app after changes: `docker compose up -d --build`.
