#!/bin/bash
# run-test.sh DEVICE TEST  runs one test of PoseTests on the simulator $SIM, with the app that was built before.
set -euo pipefail
# xcodebuild can call it a success when a name matches no test at all.
grep -q "func $2()" ios/UITests/PoseTests.swift || { echo "::error::PoseTests has no test called $2"; exit 1; }
plan=$(ls build/Products/*.xctestrun | head -1)
# What the test did and when, for whoever can read this log but not open the test results.
trap 'grep -E "^ *t = +[0-9.]+s" "results/$1-$2.log" | cut -c1-200 | tail -120 || true' EXIT
xcodebuild test-without-building -xctestrun "$plan" -destination "id=$SIM" -parallel-testing-enabled NO \
  -only-testing:"ForTheWavesUITests/PoseTests/$2" -resultBundlePath "results/$1-$2.xcresult" |
  tee "results/$1-$2.log" | xcbeautify --renderer github-actions
