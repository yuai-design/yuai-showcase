# Linear · Yuai (Multi-Target Issue Tracker Showcase)

A single `.yuai` application ([`app/main.yuai`](app/main.yuai)) targeting **Web**, **iOS (SwiftUI)**, and **Android (Jetpack Compose)** with native target-adaptive components (`ios::NavigationStack`, `material3::TopAppBar`, `Divider`, `Select`, `Textarea`, `Checkbox`, `Form`).

## Features
- Multi-project workspace (`Core Engine`, `Design System`, `Mobile Apps`) with live open-issue counts
- Issue list with search, status filter, and urgent/high priority toggle
- Full issue creation form (project, title, description, priority, assignee, tags)
- Issue detail panel with live status/priority/assignee updates, tag add/remove, and threaded comments
- Component-local VM tests (`yuai test app/main.yuai`)

## Verify & Compile
```bash
yuai check app/main.yuai --targets web,ios,android
yuai test app/main.yuai
yuai compile app/main.yuai -o dist
```

## Run Targets
- **Web (Node SSR + `yuai-wire/v1` Bridge):**
  ```bash
  node web/smoke.mjs
  node web/server.mjs
  ```
- **iOS (SwiftUI Simulator):**
  ```bash
  ./ios/build-ios.sh
  xcrun simctl install booted ios/build/LinearYuai-iOS.app
  xcrun simctl launch booted dev.yuai.linear
  ```
- **Android (Jetpack Compose):**
  Copy `dist/main.ybc` to `app/src/main/assets/main.ybc` in an Android project depending on `yuai-source-jvm` and `yuai-target-compose`, and use [`android/MainActivity.kt`](android/MainActivity.kt).
