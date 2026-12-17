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
  html, body {
    margin: 0; padding: 0; min-height: 100vh;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 14px; line-height: 1.5;
    background: #0b0e14; color: #e6edf3;
    -webkit-font-smoothing: antialiased;
  }
  #app { min-height: 100vh; }
  [data-yuai-tag="Column"] { display: flex; flex-direction: column; }
  [data-yuai-tag="Row"] { display: flex; flex-direction: row; align-items: center; }
  [data-yuai-tag="Spacer"] { flex: 1; }
  [data-yuai-tag="ScrollView"] { overflow-y: auto; max-height: 76vh; }
  hr { border: 0; border-top: 1px solid #262c36; width: 100%; margin: 16px 0; }
  h1, h2, h3 { margin: 0; letter-spacing: -0.025em; font-weight: 600; color: #f0f6fc; }
  p { margin: 0; color: #c9d1d9; }
  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, monospace;
    font-size: 12px; color: #8b949e; background: #1c212b;
    padding: 2px 7px; border-radius: 5px; border: 1px solid #2b3240;
    white-space: nowrap; flex-shrink: 0;
  }

  /* Header */
  [data-ui="header"] {
    padding: 6px 4px 14px;
    gap: 10px;
    border-bottom: 1px solid #21262d;
    margin-bottom: 16px;
  }
  [data-ui="header"] h1, [data-ui="header"] h2 { font-size: 18px; }

  /* 3-pane split layout */
  [data-ui="split"] {
    align-items: flex-start !important;
    gap: 20px !important;
    width: 100%;
  }
  [data-ui="sidebar"] {
    width: 230px; flex-shrink: 0;
    padding: 16px !important;
    gap: 12px !important;
    background: #12161f !important;
    border: 1px solid #21262d;
    border-radius: 12px;
  }
  [data-ui="sidebar"] > p {
    font-size: 11px; font-weight: 600; letter-spacing: 0.08em;
    color: #7d8590; padding: 0 6px;
  }
  [data-ui="sidebar"] [data-ui="projects"],
  [data-ui="sidebar"] [data-ui="project-list"] {
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 4px !important;
    width: 100%;
  }
  [data-ui="sidebar"] button {
    text-align: left; justify-content: flex-start;
    background: transparent; border-color: transparent;
    padding: 8px 10px; border-radius: 8px; color: #c9d1d9;
  }
  [data-ui="sidebar"] button:hover { background: #1b202c; }
  [data-ui="sidebar"] button[data-selected="true"] {
    background: #1e2433 !important; border-color: #36415c !important;
    color: #ffffff; font-weight: 600;
  }

  /* Middle issue list pane */
  [data-ui="list-pane"] {
    flex: 1 1 0; min-width: 0;
    gap: 14px !important;
  }
  [data-ui="filters"] {
    gap: 10px !important;
    background: #12161f; border: 1px solid #21262d;
    border-radius: 12px; padding: 12px 14px;
  }
  [data-ui="search-row"] { gap: 12px !important; width: 100%; }
  [data-ui="search-row"] input[type="text"],
  [data-ui="search-row"] input:not([type="checkbox"]) { flex: 1; }
  [data-ui="urgent-toggle"] { gap: 8px !important; font-size: 13px; color: #9ea7b3; white-space: nowrap; }
  [data-ui="status-tabs"] { gap: 6px !important; flex-wrap: wrap; }
  [data-ui="status-tabs"] button { padding: 5px 11px; font-size: 12px; }
  [data-ui="status-tabs"] button[data-selected="true"] {
    background: #5e6ad2 !important; border-color: #6f7bf7 !important; color: #fff;
  }

  [data-ui="issue-list"] {
    gap: 8px !important;
  }
  [data-ui="issue-row"] {
    cursor: pointer;
    align-items: flex-start !important;
    gap: 12px !important;
    padding: 13px 16px;
    border-radius: 10px;
    background: #12161f;
    border: 1px solid #21262d;
    transition: background 0.12s, border-color 0.12s;
  }
  [data-ui="issue-row"]:hover { background: #171c28; border-color: #30363d; }
  [data-ui="issue-row"][data-selected="true"] {
    background: #191f30 !important;
    border-color: #5e6ad2 !important;
    box-shadow: 0 0 0 1px rgba(94, 106, 210, 0.35);
  }
  [data-ui="issue-main"] { gap: 5px !important; flex: 1; min-width: 0; }
  [data-ui="issue-main"] > p { font-weight: 500; color: #f0f6fc; font-size: 14px; }
  [data-ui="issue-meta"] { gap: 6px !important; font-size: 12px; color: #8b949e; }

  /* Right detail pane */
  [data-ui="detail-pane"] {
    flex: 1.15 1 0; min-width: 340px;
    padding: 22px 24px !important;
    background: #12161f !important;
    border: 1px solid #21262d !important;
    border-radius: 12px !important;
  }
  [data-ui="detail"] { gap: 14px !important; }
  [data-ui="detail-top"] { gap: 10px !important; }
  [data-ui="detail-top"] > span[data-yuai-tag="Span"] {
    font-size: 12px; font-weight: 600;
    padding: 3px 10px; border-radius: 999px;
    background: rgba(248, 81, 73, 0.15); color: #ff7b72;
    border: 1px solid rgba(248, 81, 73, 0.35);
    line-height: 1.4;
  }
  [data-ui="detail"] h1, [data-ui="detail"] h2 { font-size: 20px; line-height: 1.3; }
  [data-ui="detail"] > p { color: #9ea7b3; line-height: 1.6; }
  [data-ui="meta-controls"] { gap: 10px !important; flex-wrap: wrap; }
  [data-ui="meta-controls"] select { flex: 1; min-width: 110px; }

  /* Tags & comments inside detail */
  [data-ui="detail"] [data-yuai-tag="Row"] { gap: 8px; flex-wrap: wrap; }
  [data-ui="detail"] [data-yuai-tag="Column"] { gap: 10px; }
  [data-ui="detail"] form { display: flex; flex-direction: column; gap: 10px; margin-top: 6px; }
  [data-ui="detail"] form button[type="submit"] { align-self: flex-start; }

  /* Controls */
  button {
    font: inherit; font-size: 13px; cursor: pointer;
    border-radius: 8px; border: 1px solid #30363d;
    background: #1c212b; color: #e6edf3;
    padding: 7px 13px; transition: background 0.12s, border-color 0.12s;
    white-space: nowrap;
  }
  button:hover { background: #262c38; border-color: #444c56; }
  button[data-ui="primary"] {
    background: #5e6ad2; border-color: #6f7bf7; color: #fff; font-weight: 600;
  }
  button[data-ui="primary"]:hover { background: #6f7bf7; }
  input, select, textarea {
    font: inherit; font-size: 13px;
    background: #0d1117; color: #e6edf3;
    border: 1px solid #30363d; border-radius: 8px;
    padding: 8px 11px; outline: none;
  }
  input:focus, select:focus, textarea:focus { border-color: #5e6ad2; }
  input[type="checkbox"] { width: 16px; height: 16px; accent-color: #5e6ad2; padding: 0; }
  textarea { min-height: 82px; resize: vertical; width: 100%; }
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
  <script>
    // Sync <select value="..."> initial selection on SSR before Wasm hydration attaches
    document.querySelectorAll('select[value]').forEach(s => { s.value = s.getAttribute('value'); });
  </script>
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
