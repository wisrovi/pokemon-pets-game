#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

mkdir -p .gradle-cache
docker run --rm \
  -v "$(pwd):/project" \
  -v "$(pwd)/.gradle-cache:/root/.gradle" \
  -w /project \
  ghcr.io/cirruslabs/android-sdk:34 \
  bash -c './gradlew testDebugUnitTest assembleDebug --no-daemon'

cp app/build/outputs/apk/debug/app-debug.apk wpokemon-kids-controller.apk
ls -lh wpokemon-kids-controller.apk
