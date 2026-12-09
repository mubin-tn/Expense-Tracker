#!/usr/bin/env bash
# Builds android/app/build/outputs/apk/debug/app-debug.apk.
# The first run installs the Android SDK pieces with the Android CLI.
set -euo pipefail
cd "$(dirname "$0")"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
ANDROID_CLI="$ANDROID_HOME/cmdline-tools/latest/bin/android"
[ -x "$ANDROID_CLI" ] || { echo "Android command-line tools not found in $ANDROID_HOME/cmdline-tools/latest"; exit 1; }

echo "sdk.dir=$ANDROID_HOME" > local.properties
if [ ! -d "$ANDROID_HOME/platforms/android-35" ]; then
  "$ANDROID_CLI" --no-metrics --sdk="$ANDROID_HOME" sdk install "platform-tools" "platforms;android-35" "build-tools;35.0.0"
fi

gradle --no-daemon assembleDebug
echo
echo "APK: $(pwd)/app/build/outputs/apk/debug/app-debug.apk"
