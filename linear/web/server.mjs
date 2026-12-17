import http from "node:http";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHost } from "../../../yuai-source-ts/src/index.mjs";
import { createTrackerSource } from "./tracker-data.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const bundlePath = resolve(__dirname, "../dist/main.ybc");
const bundleBytes = new Uint8Array(readFileSync(bundlePath));
const sources = createTrackerSource();
const host = createHost(bundleBytes, sources, { strict: true });

const PORT = Number(process.env.PORT || 3030);
const SECRET = process.env.YUAI_HANDOFF_SECRET || "linear-demo-secret";

const BASE_CSS = `
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #0d1117; color: #e6edf3; }
  [data-yuai-tag="Column"] { display: flex; flex-direction: column; }
  [data-yuai-tag="Row"] { display: flex; flex-direction: row; align-items: center; gap: 8px; }
  [data-yuai-tag="ScrollView"] { overflow-y: auto; max-height: 76vh; }
  hr { border: 0; border-top: 1px solid #30363d; width: 100%; margin: 6px 0; }
  button { font: inherit; cursor: pointer; border-radius: 8px; border: 1px solid #30363d; background: #21262d; color: #e6edf3; padding: 6px 12px; }
  button:hover { background: #30363d; }
  button[data-ui="primary"] { background: #5e6ad2; border-color: #6f7bf7; color: #fff; font-weight: 600; }
  button[data-ui="primary"]:hover { background: #6f7bf7; }
  input, select, textarea { font: inherit; background: #0d1117; color: #e6edf3; border: 1px solid #30363d; border-radius: 8px; padding: 6px 10px; }
  textarea { min-height: 72px; resize: vertical; width: 100%; }
  [data-role="issue-row"] { cursor: pointer; }
  [data-selected="true"] { border-color: #5e6ad2 !important; background: #1c2230 !important; }
`;

function renderPage(ssrHtml, snapshotJson) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Linear · Yuai</title>
  <style>${BASE_CSS}\n${host.css}</style>
</head>
<body>
  <div id="app">${ssrHtml}</div>
  <script id="yuai-handoff" type="application/json">${snapshotJson}</script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);

    if (req.method === "GET" && url.pathname === "/") {
      const ssr = await host.ssr({ path: "/", params: {} });
      const envelope = await host.handoff({
        route: { path: "/", params: {} },
        secret: SECRET,
        bundleUrl: "/main.ybc",
        bridgeUrl: "/_yuai/bridge",
      });
      const html = renderPage(ssr.html, JSON.stringify(envelope));
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    }

    if (req.method === "POST" && url.pathname === "/_yuai/bridge") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const batch = JSON.parse(body || "{}");
      const out = await host.handleBridgeBatch(batch);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(out));
      return;
    }

    if (req.method === "GET" && url.pathname === "/main.ybc") {
      res.writeHead(200, { "content-type": "application/octet-stream" });
      res.end(bundleBytes);
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  } catch (err) {
    res.writeHead(500, { "content-type": "text/plain" });
    res.end(String(err?.stack || err));
  }
});

server.listen(PORT, () => {
  console.log(`Linear · Yuai web server running at http://localhost:${PORT}`);
});
