#!/usr/bin/env sh
# Calls one tool of the remote MCP server (Streamable HTTP, nothing to install).
# Run: sh mcp-remote.sh   (add -H "Authorization: Bearer $BLOCKMETRIC_API_KEY" to use your key)
curl -s https://api.blockmetric.io/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_liquidation_map","arguments":{"coin":"BTC"}}}'
echo
