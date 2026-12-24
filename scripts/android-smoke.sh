#!/usr/bin/env bash
# Install the APK on the running emulator, open it, prove it stayed open, and
# then drive it: see android-device-check.mjs.
#
#   scripts/android-smoke.sh <apk> <output dir>
#
# Leaves a screenshot of the first screen and the app's log in the output
# directory either way, because a failure without them is just a red cross.
set -uo pipefail

apk="$1"
out="$2"
pkg=app.nexus.reminder
mkdir -p "$out"

# An emulator left alone dims and locks like any phone, and a web view with no
# screen to draw on reports every element as having no size.
adb shell svc power stayon true || true
adb shell input keyevent KEYCODE_WAKEUP || true
adb shell wm dismiss-keyguard || true

adb install -r "$apk" || exit 1
adb logcat -c
# Notification permission is deliberately not granted here. Asking for it is
# the app's job, and the device check answers the prompt the way a person would.
adb shell am start -W -n "$pkg/.MainActivity" || exit 1

# A web view on a software-rendered emulator takes its time.
sleep 45
adb exec-out screencap -p > "$out/first-launch.png"
adb logcat -d > "$out/logcat.txt"

status=0
if ! adb shell pidof "$pkg" > /dev/null; then
  echo "The app is not running 45 seconds after launch."
  status=1
fi
if grep -E "FATAL EXCEPTION|AndroidRuntime: Process: $pkg" "$out/logcat.txt"; then
  echo "The app crashed."
  status=1
fi
echo "screenshot: $(wc -c < "$out/first-launch.png") bytes"
[ "$status" -eq 0 ] || exit "$status"

# It starts. Now use it: set an alarm and ask Android whether it has it.
node scripts/android-device-check.mjs "$out" || exit 1

# The list lives only on this phone, so the next opening must leave a copy of
# it outside the app, without being asked.
adb shell am force-stop "$pkg"
adb shell am start -W -n "$pkg/.MainActivity" || exit 1
for _ in $(seq 30); do
  copy="$(adb shell 'ls /sdcard/Documents/Nexus/nexus-auto-*.json 2>/dev/null' | tr -d '\r' | head -1)"
  [ -n "$copy" ] && break
  sleep 2
done
if [ -z "$copy" ] || ! adb shell cat "$copy" | grep -q '"format":"nexus-backup"'; then
  echo "FAIL  no daily copy in Documents/Nexus"
  exit 1
fi
echo "  ok   a daily copy was saved: $copy"
