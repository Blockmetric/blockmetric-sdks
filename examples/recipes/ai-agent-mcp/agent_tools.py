"""Tools for an AI agent: four Blockmetric functions with JSON-Schema definitions that any tool-calling LLM API accepts
(pass TOOLS to your model, run call_tool(name, args) when it asks, send the result back). Python 3.9+, standard
library only. The answers are trimmed to what a model needs, with the time of the data and the credit line.

    export BLOCKMETRIC_API_KEY=bm_live_...            # optional: without a key the tools use keyless public access
    export BLOCKMETRIC_BASE_URL=https://api.blockmetric.io/v1
    python agent_tools.py                              # demo: prints every tool and one call of each

Context for the model: put the text of /llms.txt into the system prompt; it lists every endpoint in one page.
"""
import json
import os
import urllib.error
import urllib.parse
import urllib.request

BASE = os.environ.get("BLOCKMETRIC_BASE_URL", "").rstrip("/")
KEY = os.environ.get("BLOCKMETRIC_API_KEY")


def api(path, **params):
    query = urllib.parse.urlencode({k: v for k, v in params.items() if v not in (None, "")})
    headers = {"Authorization": f"Bearer {KEY}"} if KEY else {"X-Blockmetric-Access": "public"}
    try:
        with urllib.request.urlopen(urllib.request.Request(f"{BASE}{path}?{query}", headers=headers), timeout=30) as res:
            return json.load(res)
    except urllib.error.HTTPError as e:
        err = json.load(e).get("error", {})  # errors go back to the model as data, so it can correct the call
        return {"error": err.get("code"), "message": err.get("message")}


def meta(b):
    return {"updatedAt": b["meta"]["updatedAt"], "credit": b["meta"]["attribution"]["text"]}


# Tool definitions (JSON Schema). Some SDKs call the schema field input_schema instead of parameters.
TOOLS = [
    {"name": "liquidation_clusters", "description": "Where liquidations would happen next for one coin: the largest clusters of liquidation prices above and below the current price, from real tracked Hyperliquid positions. Distance is a fraction of the price (0.02 = 2 %).", "parameters": {"type": "object", "properties": {"coin": {"type": "string", "description": "Coin, e.g. BTC, ETH, HYPE"}}, "required": ["coin"]}},
    {"name": "liquidations_summary", "description": "Liquidations that happened: long and short USD, count, per venue and the largest single one over the last hours.", "parameters": {"type": "object", "properties": {"coin": {"type": "string"}, "hours": {"type": "integer", "minimum": 1, "maximum": 168, "default": 24}}}},
    {"name": "funding", "description": "Funding rates of one coin on every venue (annualised fractions, 0.10 = 10 % a year) and the spread between them.", "parameters": {"type": "object", "properties": {"coin": {"type": "string"}}, "required": ["coin"]}},
    {"name": "whale_moves", "description": "Recent position changes of large tracked Hyperliquid wallets (open, add, cut, close, flip, liquidated), newest first.", "parameters": {"type": "object", "properties": {"coin": {"type": "string"}, "min_usd": {"type": "number", "default": 1000000}, "limit": {"type": "integer", "default": 10, "maximum": 50}}}},
]


def call_tool(name, args):
    if name == "liquidation_clusters":
        b = api(f"/heatmap/{urllib.parse.quote(args['coin'])}", tf="15m", hours=1, clusters=5)
        if "error" in b:
            return b
        c = b["data"].get("clusters") or {"mark": None, "above": [], "below": []}
        pick = lambda x: {"price": x["price"], "usd": round(x["usd"]), "distance": round(x["distance"], 4)}  # noqa: E731
        return {"coin": b["data"]["coin"], "mark": c["mark"], "above": [pick(x) for x in c["above"]], "below": [pick(x) for x in c["below"]], **meta(b)}
    if name == "liquidations_summary":
        b = api("/liquidations/summary", coin=args.get("coin"), hours=args.get("hours", 24))
        if "error" in b:
            return b
        d = b["data"]
        return {k: d[k] for k in ("hours", "totalUsd", "longUsd", "shortUsd", "count", "byVenue", "largest")} | meta(b)
    if name == "funding":
        b = api("/funding", coin=args["coin"])
        if "error" in b:
            return b
        if not b["data"]:
            return {"error": "not_found", "message": f"No funding for {args['coin']}"}
        r = b["data"][0]
        return {"coin": r["coin"], "byVenue": {v: (x or {}).get("fundingApr") for v, x in r["byVenue"].items()}, "aprSpread": r["aprSpread"], **meta(b)}
    if name == "whale_moves":
        b = api("/whales/feed", coin=args.get("coin"), minUsd=args.get("min_usd", 1_000_000), limit=min(args.get("limit", 10), 50))
        if "error" in b:
            return b
        moves = [{"ts": e["ts"], "wallet": e.get("label") or e["address"], "coin": e["coin"], "kind": e["kind"], "side": e["side"], "usdDelta": round(e["usdDelta"]), "price": e["price"]} for e in b["data"]]
        return {"moves": moves, **meta(b)}
    return {"error": "unknown_tool", "message": f"No tool named {name}"}


if __name__ == "__main__":
    if not BASE:
        raise SystemExit("Set BLOCKMETRIC_BASE_URL, e.g. https://api.blockmetric.io/v1")
    for t in TOOLS:
        print(f"{t['name']}({', '.join(t['parameters']['properties'])})")
    print()
    for name, args in [("liquidation_clusters", {"coin": "BTC"}), ("liquidations_summary", {"hours": 24}), ("funding", {"coin": "ETH"}), ("whale_moves", {"limit": 3})]:
        print(f"{name}({json.dumps(args)}) ->", json.dumps(call_tool(name, args), ensure_ascii=False))
