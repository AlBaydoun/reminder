#!/usr/bin/env bash
# Install the APK on the running emulator, open it, and prove it stayed open.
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

adb install -r "$apk" || exit 1
adb logcat -c
# Android 13+ asks before an app may post notifications; answer for it so the
# screenshot is of the app and not of a permission dialog.
adb shell pm grant "$pkg" android.permission.POST_NOTIFICATIONS || true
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
# The page reports its own errors through the web view's console.
grep -E "Capacitor/Console.*(Uncaught|Error)" "$out/logcat.txt" | head -20 || true

echo "screenshot: $(wc -c < "$out/first-launch.png") bytes"
exit $status
