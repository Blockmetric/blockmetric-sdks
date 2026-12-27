#!/bin/sh
# Blockmetric RPC with curl. Set BLOCKMETRIC_RPC_URL and BLOCKMETRIC_RPC_TOKEN first (example with a placeholder
# address, https://YOUR_ENDPOINT: your team receives its endpoint address and token when access is granted).

# 1. The latest block on Ethereum (the chain is the first path segment, the token the second).
curl -s "$BLOCKMETRIC_RPC_URL/eth/$BLOCKMETRIC_RPC_TOKEN" -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}'

# 2. A batch: three calls in one HTTP request on Base (each call counts as one credit).
curl -s "$BLOCKMETRIC_RPC_URL/base/$BLOCKMETRIC_RPC_TOKEN" -H "Content-Type: application/json" -d '[
  {"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]},
  {"jsonrpc":"2.0","id":2,"method":"eth_chainId","params":[]},
  {"jsonrpc":"2.0","id":3,"method":"eth_getBalance","params":["0x0000000000000000000000000000000000000000","latest"]}
]'

# 3. The token in a header instead of the URL (keeps it out of access logs).
curl -s "$BLOCKMETRIC_RPC_URL/arbitrum" -H "Authorization: Bearer $BLOCKMETRIC_RPC_TOKEN" -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"eth_gasPrice","params":[]}'

# 4. HyperCore (Hyperliquid info API, read types): positions of one account.
curl -s "$BLOCKMETRIC_RPC_URL/hypercore/$BLOCKMETRIC_RPC_TOKEN" -H "Content-Type: application/json" \
  -d '{"type":"clearinghouseState","user":"0x0000000000000000000000000000000000000000"}'
