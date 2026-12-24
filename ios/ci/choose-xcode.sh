#!/bin/bash
# Finds an installed Xcode that can use the iPhone Duo and an ordinary iPhone simulator on this machine, and tells the
# steps that follow which ones to use (DEVELOPER_DIR, DUO, PHONE). Writes what it saw to results/.
#
# Only Xcode 27.3 can fold the iPhone Duo from a test. It may come without its own simulators, so first make sure that
# it accepts the ones that are here. Older versions still build and test everything but the folds.
set -euo pipefail
mkdir -p results
for version in 27.3 27.2; do
  export DEVELOPER_DIR="/Applications/Xcode_$version.app/Contents/Developer"
  [ -d "$DEVELOPER_DIR" ] || continue
  sdk=$(xcrun --sdk iphonesimulator --show-sdk-version)
  if ! xcrun simctl list runtimes | grep -q "^iOS $sdk "; then
    runtime=$(xcrun simctl list runtimes -j | python3 ios/ci/sims.py runtime)
    echo "No iOS $sdk simulators here. Using iOS build $runtime with the $sdk tools."
    xcrun simctl runtime match set "iphoneos$sdk" "$runtime" || true
  fi
  xcrun simctl list devices available -j > results/devices.json
  duo=$(python3 ios/ci/sims.py device "iPhone Duo" < results/devices.json)
  phone=$(python3 ios/ci/sims.py device "iPhone 18 Pro" "iPhone 17" < results/devices.json)
  seen="results/destinations-$version.txt"
  xcodebuild -project ios/ForTheWaves.xcodeproj -scheme ForTheWaves -showdestinations > "$seen" 2>&1 || true
  usable=$(sed '/Ineligible destinations/,$d' "$seen")
  if grep -q "$duo" <<< "$usable" && grep -q "$phone" <<< "$usable"; then
    echo "Using Xcode $version, iPhone Duo $duo, iPhone $phone"
    { echo "DEVELOPER_DIR=$DEVELOPER_DIR"; echo "DUO=$duo"; echo "PHONE=$phone"; } >> "$GITHUB_ENV"
    exit 0
  fi
  cat "$seen"
  echo "::warning::Xcode $version cannot use the simulators on this machine."
done
echo "::error::No installed Xcode can use the iPhone Duo and iPhone simulators on this machine."
exit 1
