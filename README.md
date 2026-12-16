# yuai-showcase

Flagship multi-target showcase for [Yuai](https://github.com/yuai-design/yuai): **one `.yuai` application** ([`app/main.yuai`](app/main.yuai)) running simultaneously across:

- **Web SSR → Client VM Hydration** (`yuai-bridge` `HandoffEnvelope` + `BridgeRequest`/`BridgeResponse`, 0ms local `bind={draft}` input)
- **htmx Stateless Server-Driven Mode** (`yuai-target-htmx` with HMAC-signed `.ysnap`)
- **Ratatui Terminal UI** (`yuai-target-ratatui` `BridgeSession` hydrated from the exact same `HandoffEnvelope`)
- **Real-Time Push Streams** (`yuai-bridge::StreamHub` delivering `StreamDelta::Append` + SSE frames into `.window(4)`)

## Testing

```bash
cargo test
```
