"""Quickstart with the Python SDK: 24h liquidation totals and the largest BTC heatmap clusters.

Run: pip install -r requirements.txt && python quickstart.py
Works without a key (keyless access); set BLOCKMETRIC_API_KEY for the limits of your key.
"""
from blockmetric import Blockmetric, heatmap_clusters

client = Blockmetric(public_access=True)  # keyless access without the stderr hint; a key always wins

res = client.liquidation_summary(hours=24)
s = res["data"]
print(f"24h liquidations: ${s['totalUsd']:,.0f} (longs ${s['longUsd']:,.0f}, shorts ${s['shortUsd']:,.0f})")

hm = client.heatmap("BTC", tf="15m", hours=24, cells="sides")["data"]
c = heatmap_clusters(hm, top=3) or {"above": [], "below": []}
for x in c["above"]:
    print(f"shorts liquidate at {x['price']:,.0f} (+{x['distance']:.1%}): ${x['usd']:,.0f}")
for x in c["below"]:
    print(f"longs liquidate at {x['price']:,.0f} ({x['distance']:.1%}): ${x['usd']:,.0f}")

print((res["meta"].get("attribution") or {}).get("text", ""))
