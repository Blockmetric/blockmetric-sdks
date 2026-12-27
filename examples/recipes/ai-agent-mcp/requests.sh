#!/bin/sh
# Everything an agent needs to read, without a key. SITE is the site root, e.g. https://blockmetric.io.

# 1. llms.txt: the API in one page (endpoints, auth, limits). Put it into the system prompt.
curl -s "$SITE/llms.txt"

# 2. The full reference as Markdown: every parameter, field and a real example response.
curl -s "$SITE/llms-api.txt"

# 3. The agent skill: how to fetch the data and present it (with the credit line).
curl -s "$SITE/llms-skill.md"

# 4. OpenAPI 3.1 for frameworks that build tools from a spec.
curl -s "$SITE/api/v1/openapi.json"

# 5. A first call without a key (keyless public access: free tier, 24 hours of history).
curl -s -H "X-Blockmetric-Access: public" "$SITE/api/v1/heatmap/BTC?tf=15m&hours=1&clusters=5"
