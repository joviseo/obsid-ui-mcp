#!/usr/bin/env node
/**
 * stdio entry point — the default transport for local MCP clients
 * (Claude Code, Cursor, Claude Desktop, …).
 *
 * Logs go to stderr only; stdout is reserved for the MCP protocol.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";

async function main() {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write(
    "[obsid-ui-mcp] v1.0.0 ready on stdio (5 tools · free core + design rules · Pro source excluded)\n",
  );
}

main().catch((error) => {
  process.stderr.write(
    `[obsid-ui-mcp] fatal: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  );
  process.exit(1);
});
