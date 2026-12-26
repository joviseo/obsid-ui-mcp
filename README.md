# obsid-ui-mcp

Free MCP server for [Obsid UI](https://obsid-ui.vercel.app) — the dark, precise React UI library for modern SaaS.

It serves the **12 free MIT core components** (full source, usage example, install command, accessibility notes) and the **8 house rules** (anti-slop design rules, colour tokens, type guidance) to Claude Code, Cursor, Claude Desktop or any MCP client over **stdio**.

**Pro blocks are metadata only.** The 8 Pro blocks are listed by title and one-line summary with a link to the lifetime pass. Their source code is not bundled in this package and is never returned by any tool.

## Connect

Claude Code — run once:

```bash
claude mcp add obsid-ui -- npx -y github:joviseo/obsid-ui-mcp
```

Cursor (`~/.cursor/mcp.json`) and Claude Desktop (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "obsid-ui": {
      "command": "npx",
      "args": ["-y", "github:joviseo/obsid-ui-mcp"]
    }
  }
}
```

Local checkout (from the `obsid-ui` repo root):

```bash
npm --prefix packages/mcp-server install
npm --prefix packages/mcp-server run build
node packages/mcp-server/dist/stdio.js
```

## Tools

| Tool | What it returns |
| --- | --- |
| `list_components` | The 12 free core components (name, title, category, summary, install). `tier: "all"` adds the 8 Pro blocks as metadata only. |
| `get_component` | Free: complete TypeScript source files, usage example, install command, dependencies, a11y notes. Pro: title, summary, lifetime pass link — no source. |
| `search_components` | Keyword search over the free core and Pro titles/summaries. Each result says whether source is included. |
| `get_design_rules` | The 8 house rules, 12 colour tokens (hex + CSS variable), 3 type roles, contrast and motion rules. |
| `get_install_snippet` | `components.json` registry namespace, `npx shadcn@latest add @obsid/<name>` commands, and MCP client snippets. Refuses Pro blocks cleanly. |

## Development

```bash
npm install
npm run build      # tsc → dist/
npm run typecheck
npm test           # builds + runs tests/smoke.mjs over real stdio
```

The bundled catalog (`src/data/catalog.ts`) is generated from the showcase repository by `scripts/build-registry.ts` (`npm run registry` at the repo root) — do not edit it by hand.

## Licence

MIT. Free core components are MIT; Pro blocks are sold separately with the Obsid Pro lifetime pass.
