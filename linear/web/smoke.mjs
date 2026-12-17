import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { createHost } from "../../../yuai-source-ts/src/index.mjs";
import { createTrackerSource } from "./tracker-data.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const bundleBytes = new Uint8Array(
  readFileSync(resolve(__dirname, "../dist/main.ybc")),
);

const sources = createTrackerSource();
const host = createHost(bundleBytes, sources, { strict: true });

// 1. Verify SSR rendering
const ssr = await host.ssr({ path: "/", params: {} });
assert.ok(ssr.html.includes("Linear · Yuai"), "SSR should render app title");
assert.ok(ssr.html.includes("ENG-101"), "SSR should render seeded issue ENG-101");
assert.ok(ssr.html.includes("Core Engine"), "SSR should render Core Engine project");
assert.ok(ssr.html.includes("<hr"), "SSR should render Divider primitive as <hr>");
assert.ok(ssr.html.includes("Stephen"), "SSR should render assignee Stephen");
assert.ok(ssr.html.includes("Benchmarked dirty-flag"), "SSR should render comments");

// 2. Verify interactive session + handoff
const session = await host.createSession({ path: "/", params: {} });
const initialHtml = session.renderHtml();
assert.ok(initialHtml.includes("ENG-101"), "Session should render ENG-101");

// Verify handoff snapshot + bridge round-trip (yuai-wire/v1)
const envelope = await host.handoff({
  route: { path: "/", params: {} },
  secret: "linear-demo-secret",
  bundleUrl: "/main.ybc",
  bridgeUrl: "/_yuai/bridge",
});
assert.equal(envelope.version, 1, "Handoff envelope should be v1");
assert.ok(envelope.snapshot, "Handoff should include signed base64 snapshot");

// Verify Tracker source commands work directly via yuai-wire/v1 bridge batch
const bridgeRes = await host.handleBridgeBatch({
  requests: [
    {
      op: "command",
      command_id: 1,
      source: "Tracker",
      command: "createIssue",
      args: {
        projectId: "core",
        title: "Verify Linear web bridge",
        description: "End-to-end check",
        priority: "urgent",
        assignee: "Maya",
        tags: "web,bridge",
      },
    },
  ],
});
assert.equal(bridgeRes.responses.length, 1);
assert.equal(bridgeRes.responses[0].ok, true);
assert.equal(bridgeRes.responses[0].value.key, "ENG-107");

// Re-SSR after command to verify state persisted in source
const ssrAfter = await host.ssr({ path: "/", params: {} });
assert.ok(ssrAfter.html.includes("ENG-107"), "New issue ENG-107 should appear in SSR");
assert.ok(ssrAfter.html.includes("Verify Linear web bridge"), "New issue title should appear");

session.close();
console.log("PASS: Linear Web host SSR, strict source validation, handoff, and bridge verified.");
