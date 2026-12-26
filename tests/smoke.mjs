/**
 * End-to-end smoke test for the Obsid UI MCP server.
 * Spawns dist/stdio.js over stdio, calls every tool and checks the security
 * boundary: Pro source never appears in any response or build artifact.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.resolve(here, "../dist/stdio.js");

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [serverPath],
  stderr: "pipe",
});
const client = new Client({ name: "obsid-ui-smoke", version: "1.0.0" });
await client.connect(transport);

function parse(result) {
  assert.ok(!result.isError, `Unexpected tool error: ${JSON.stringify(result)}`);
  const part = result.content.find((item) => item.type === "text");
  assert.ok(part, "no text content");
  return JSON.parse(part.text);
}

// 1 ── tools list
const { tools } = await client.listTools();
const names = tools.map((tool) => tool.name).sort();
assert.deepEqual(names, [
  "get_component",
  "get_design_rules",
  "get_install_snippet",
  "list_components",
  "search_components",
]);
console.log("tools:", names.join(", "));

// 2 ── list_components: free only by default
const free = parse(await client.callTool({ name: "list_components", arguments: {} }));
assert.equal(free.total, 12);
assert.ok(free.components.every((c) => c.tier === "free" && c.sourceIncluded === true));
assert.ok(free.components.every((c) => c.install === `npx shadcn@latest add @obsid/${c.name}`));
console.log("list_components(free): 12 free components");

// 3 ── list_components: tier all = 12 free + 8 pro metadata only
const all = parse(await client.callTool({ name: "list_components", arguments: { tier: "all" } }));
assert.equal(all.total, 20);
const pro = all.components.filter((c) => c.tier === "pro");
assert.equal(pro.length, 8);
assert.ok(pro.every((c) => c.sourceIncluded === false && c.install === null));
assert.equal(all.components.find((c) => c.name === "spotlight-button").sourceIncluded, true);
console.log("list_components(all): 12 free + 8 Pro metadata");

// 4 ── get_component: free returns source
const button = parse(await client.callTool({ name: "get_component", arguments: { name: "spotlight-button" } }));
assert.equal(button.tier, "free");
assert.equal(button.install, "npx shadcn@latest add @obsid/spotlight-button");
assert.equal(button.files.length, 1);
assert.ok(button.files[0].content.includes("export const SpotlightButton"));
assert.ok(button.example.includes("@/components/ui/obsid/spotlight-button"));
assert.ok(button.accessibility.length > 10);

const cmd = parse(await client.callTool({ name: "get_component", arguments: { name: "command-trigger" } }));
assert.equal(cmd.tier, "free");
assert.equal(cmd.files.length, 2);
assert.ok(cmd.files.some((f) => f.content.includes("export function CommandPalette")));
assert.ok(cmd.files.some((f) => f.content.includes("export const Kbd")));
console.log("get_component(free): spotlight-button + command-trigger source returned");

// 5 ── get_component: every Pro block returns metadata only, never source
const PRO_IDS = [
  "hero-spotlight-spread",
  "bento-feature-grid",
  "pricing-table-toggle",
  "social-proof-wall",
  "changelog-timeline",
  "ai-prompt-bar",
  "analytics-mini-dashboard",
  "auth-waitlist-card",
];
for (const id of PRO_IDS) {
  const res = parse(await client.callTool({ name: "get_component", arguments: { name: id } }));
  assert.equal(res.tier, "pro", id);
  assert.equal(res.sourceIncluded, false, id);
  assert.equal(res.files, undefined, id);
  assert.equal(res.example, undefined, id);
  assert.ok(res.lifetimePass.url.includes("#pricing"), id);
  const text = JSON.stringify(res);
  assert.ok(!text.includes("export function"), `${id} leaked source code`);
  assert.ok(!text.includes("export const"), `${id} leaked source code`);
}
console.log("get_component(pro): 8 Pro blocks metadata only, no source");

// 6 ── search_components across both tiers
const pricing = parse(await client.callTool({ name: "search_components", arguments: { query: "pricing" } }));
assert.ok(
  pricing.results.some((r) => r.name === "pricing-table-toggle" && r.sourceIncluded === false),
);
const toastSearch = parse(await client.callTool({ name: "search_components", arguments: { query: "toast" } }));
assert.ok(toastSearch.results.some((r) => r.name === "toast-stack" && r.sourceIncluded === true));
const palette = parse(await client.callTool({ name: "search_components", arguments: { query: "search palette" } }));
assert.ok(palette.results.some((r) => r.name === "command-trigger" && r.sourceIncluded === true));
const trap = parse(await client.callTool({ name: "search_components", arguments: { query: "focus trap" } }));
assert.ok(trap.results.some((r) => r.name === "modal-dialog"));
console.log("search_components: tier mix, palette, focus trap OK");

// 7 ── get_design_rules
const rules = parse(await client.callTool({ name: "get_design_rules", arguments: {} }));
assert.equal(rules.houseRules.length, 8);
assert.ok(JSON.stringify(rules).includes("Obsidian before black"));
assert.equal(rules.colourTokens.length, 12);
assert.ok(rules.colourTokens.some((t) => t.hex === "#09090B"));
assert.equal(rules.typography.length, 3);
console.log("get_design_rules: 8 rules + 12 tokens + 3 type roles");

// 8 ── get_install_snippet
const snip = await client.callTool({ name: "get_install_snippet", arguments: { component: "spotlight-button" } });
const snipText = snip.content[0].text;
assert.ok(snipText.includes("npx shadcn@latest add @obsid/spotlight-button"));
assert.ok(snipText.includes("components.json"));
assert.ok(snipText.includes("claude mcp add obsid-ui"));
assert.ok(snipText.includes("github:joviseo/obsid-ui-mcp"));

const allSnip = await client.callTool({ name: "get_install_snippet", arguments: {} });
assert.equal(allSnip.content[0].text.match(/npx shadcn@latest add @obsid\//g).length, 12);

const proSnip = await client.callTool({
  name: "get_install_snippet",
  arguments: { component: "bento-feature-grid" },
});
assert.ok(proSnip.content[0].text.includes("Pro block"));
assert.ok(proSnip.content[0].text.includes("#pricing"));
assert.ok(!proSnip.content[0].text.includes("npx shadcn@latest add @obsid/bento"));
console.log("get_install_snippet: free commands + Pro refusal OK");

// 9 ── unknown component is a clean error
const unknown = await client.callTool({ name: "get_component", arguments: { name: "nope" } });
assert.equal(unknown.isError, true);

// 10 ── build artifact scan: no Pro implementation strings in dist/
const distDir = path.resolve(here, "../dist");
const collected = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".js")) collected.push(full);
  }
}
walk(distDir);
const bundle = collected.map((file) => readFileSync(file, "utf8")).join("\n");
const PRO_MARKERS = [
  "Ship the dashboard your customers screenshot.", // HeroSpotlightSpread
  "cache.purge · /pricing · 3 regions", // BentoFeatureGrid
  "Keep the pricing page one screen tall.", // PricingTableToggle
  "The best dashboard we have ever shipped.", // SocialProofWall
  "Audit log streaming over SSE", // ChangelogTimeline
  "Here is a launch note for your release", // AiPromptBar
  "Net revenue retention is holding at 118%.", // AnalyticsMiniDashboard
  "A calm start to your workspace.", // AuthWaitlistCard
];
for (const marker of PRO_MARKERS) {
  assert.ok(!bundle.includes(marker), `Pro source marker found in dist: ${marker}`);
}
console.log(`dist scan: ${collected.length} JS files, 0 Pro source markers`);

await client.close();
console.log("SMOKE OK — all assertions passed");
