#!/usr/bin/env bash
# Turn the Pi's display on or off: pi/screen.sh on|off
# Works from cron and over SSH (finds the desktop's Wayland session itself).
set -euo pipefail

action="${1:-}"
[[ $action == on || $action == off ]] || { echo "Usage: $0 on|off" >&2; exit 1; }

export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
if [[ -z ${WAYLAND_DISPLAY:-} ]]; then
  for sock in "$XDG_RUNTIME_DIR"/wayland-[0-9]; do
    [[ -S $sock ]] && export WAYLAND_DISPLAY="${sock##*/}" && break
  done
fi
[[ -n ${WAYLAND_DISPLAY:-} ]] || { echo "No desktop session found (is the Pi logged in?)" >&2; exit 1; }

exec wlopm "--$action" '*'
