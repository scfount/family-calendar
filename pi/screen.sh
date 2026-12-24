#!/usr/bin/env bash
# Turn the Pi's display on or off: pi/screen.sh on|off
# or, every minute from cron, at the times chosen in Setup: pi/screen.sh schedule
# Works from cron and over SSH (finds the desktop's Wayland session itself).
set -euo pipefail

action="${1:-}"
[[ $action == on || $action == off || $action == schedule ]] || { echo "Usage: $0 on|off|schedule" >&2; exit 1; }

if [[ $action == schedule ]]; then
  # Prints on or off if this is the minute to switch. Any other minute does
  # nothing, so a display switched by hand stays that way until the next time.
  action="$(python3 - "$(dirname "${BASH_SOURCE[0]}")/../data/store.json" "$(date +%H:%M)" <<'PY'
import json, sys

path, now = sys.argv[1:]
# Same defaults as DEFAULT_PREFS in src/lib/types.ts.
screen = {"scheduled": True, "on": "06:00", "off": "23:00"}
try:
    with open(path) as f:
        screen.update(json.load(f).get("prefs", {}).get("screen", {}))
except FileNotFoundError:
    pass
if screen["scheduled"]:
    print({screen["on"]: "on", screen["off"]: "off"}.get(now, ""))
PY
)"
  [[ -n $action ]] || exit 0
fi

export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
if [[ -z ${WAYLAND_DISPLAY:-} ]]; then
  for sock in "$XDG_RUNTIME_DIR"/wayland-[0-9]; do
    [[ -S $sock ]] && export WAYLAND_DISPLAY="${sock##*/}" && break
  done
fi
[[ -n ${WAYLAND_DISPLAY:-} ]] || { echo "No desktop session found (is the Pi logged in?)" >&2; exit 1; }

exec wlopm "--$action" '*'
