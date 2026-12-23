#!/usr/bin/env bash
# Kiosk launcher, started by labwc at login (see setup-kiosk.sh). Waits for
# the app, then runs Chromium full screen. When Chromium exits or is killed
# (deploy.sh does this after an update), the script re-executes itself, so a
# freshly deployed version of this file takes effect without a reboot.
URL="${FC_URL:-http://localhost:3000}"
# Page zoom. 1.5 suits the 2160x1440 Waveshare panel; lower it for smaller screens.
ZOOM="${FC_ZOOM:-1.5}"
# Browser language: decides date and time formats (en-US = 12-hour, "December 19").
LANGUAGE_TAG="${FC_LANG:-en-US}"
# On Linux, Chromium takes its locale from the environment, not just --lang.
export LANG="${LANGUAGE_TAG/-/_}.UTF-8" LANGUAGE="${LANGUAGE_TAG/-/_}"

until curl -sf -o /dev/null "$URL/api/state"; do sleep 3; done

BROWSER="$(command -v chromium || command -v chromium-browser)"
PREFS="$HOME/.config/chromium/Default/Preferences"

# Park the mouse pointer in the corner (labwc can't hide it; touch doesn't move it).
if command -v wlrctl >/dev/null; then
  (sleep 8 && wlrctl pointer move 10000 10000) &
fi

# Don't offer "Restore pages?" after a crash or a kill.
[[ -f $PREFS ]] && sed -i 's/"exit_type":"Crashed"/"exit_type":"Normal"/' "$PREFS"
"$BROWSER" --kiosk --noerrdialogs --disable-infobars \
  --disable-session-crashed-bubble --password-store=basic \
  --check-for-update-interval=31536000 --overscroll-history-navigation=0 \
  --disable-pinch --force-device-scale-factor="$ZOOM" \
  --lang="$LANGUAGE_TAG" --accept-lang="$LANGUAGE_TAG" "$URL"
sleep 3
exec "$0" "$@"
