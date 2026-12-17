#!/usr/bin/env bash
set -euo pipefail

IOS_DIR="$(cd "$(dirname "$0")" && pwd)"
LINEAR_DIR="$(cd "$IOS_DIR/.." && pwd)"
REPOS_ROOT="$(cd "$LINEAR_DIR/../.." && pwd)"
YUAI_CORE="$REPOS_ROOT/yuai"
YUAI_SOURCE_SWIFT="$REPOS_ROOT/yuai-source-swift"
YUAI_TARGET_SWIFTUI="$REPOS_ROOT/yuai-target-swiftui"

OUT="$IOS_DIR/build"
IOS_APP="$OUT/LinearYuai-iOS.app"
mkdir -p "$IOS_APP"

cp "$IOS_DIR/Info.plist" "$IOS_APP/Info.plist"
cp "$LINEAR_DIR/dist/main.ybc" "$IOS_APP/main.ybc"

SOURCES=(
  "$YUAI_SOURCE_SWIFT/Sources/YuaiSource/YuaiRuntime.swift"
  "$YUAI_TARGET_SWIFTUI/Sources/YuaiTargetSwiftUI/YuaiView.swift"
  "$IOS_DIR/LinearApp.swift"
)

echo "==> Compiling LinearYuai-iOS.app (arm64-apple-ios17.0-simulator)..."
xcrun --sdk iphonesimulator swiftc \
  -target arm64-apple-ios17.0-simulator \
  -import-objc-header "$YUAI_CORE/include/yuai.h" \
  "${SOURCES[@]}" \
  "$YUAI_CORE/target/aarch64-apple-ios-sim/release/libyuai.a" \
  -o "$IOS_APP/LinearYuai"

echo "==> Built: $IOS_APP"
