#!/usr/bin/env sh
# Talks to the local MCP server over stdio (protocol 2026-07-28, no handshake): describes the server, then calls one tool.
# Run: sh mcp-stdio.sh   (Node 18+; BLOCKMETRIC_API_KEY is optional)
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28"}}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_liquidation_map","arguments":{"coin":"BTC"},"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28"}}}' \
  | npx -y blockmetric-mcp
