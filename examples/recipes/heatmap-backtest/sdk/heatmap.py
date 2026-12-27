"""Fetch the liquidation heatmap of a coin with the blockmetric SDK and print the largest clusters above and below the
mark; optionally save the whole grid as CSV (one row per column and price bucket with USD at risk).

    pip install blockmetric
    python heatmap.py BTC --tf 15m --hours 24 --top 5 --csv btc-heatmap.csv
    python heatmap.py BTC --tf 1h --hours 336 --to 2026-10-14T00:00:00Z   # an earlier window

Works without a key (keyless access: the last 24 hours); BLOCKMETRIC_API_KEY raises the limits and the history.
"""

import argparse
import sys
from typing import IO, Any, Mapping, Optional, Sequence

from blockmetric import Blockmetric, BlockmetricError, heatmap_clusters


def usd(n: float) -> str:
    return f"${n / 1e9:.2f}B" if n >= 1e9 else f"${n / 1e6:.2f}M" if n >= 1e6 else f"${n / 1e3:.1f}k" if n >= 1e3 else f"${n:.0f}"


def write_csv(h: Mapping[str, Any], out: IO[str]) -> None:
    """Long-form CSV of the grid: time, price, long USD, short USD, mark (cells with zero on both sides are left out)."""
    out.write("time,price,long_usd,short_usd,mark\n")
    has = h.get("hasSnapshot") or []
    for col, t in enumerate(h["times"]):
        if col < len(has) and has[col] is False:
            continue  # gap: no snapshot for that column
        for row, p in enumerate(h["prices"]):
            lo = h["longCells"][col][row] or 0
            sh = h["shortCells"][col][row] or 0
            if lo or sh:
                mark = h["mark"][col]
                out.write(f"{t},{p},{lo},{sh},{'' if mark is None else mark}\n")


def report(h: Mapping[str, Any], top: int = 5) -> str:
    c = heatmap_clusters(h, top=top)
    if not c:
        return f"No heatmap snapshots for {h['coin']} in this window."

    def line(x: Mapping[str, Any]) -> str:
        return f"  {x['price']:>12}  {usd(x['usd']):>9}  {(x['distance'] or 0) * 100:>6.2f} %  {'shorts' if x['side'] == 'short' else 'longs'}"

    return "\n".join(
        [
            f"{h['coin']} liquidation heatmap: {len(h['times'])} columns of {h.get('tf')} from {h['times'][0]} to {c['time']}",
            f"mark {c['mark']} · liquidatable now: longs {usd(c['longUsd'])}, shorts {usd(c['shortUsd'])}",
            "",
            "Above the mark (short liquidations):",
            *([line(x) for x in c["above"]] or ["  -"]),
            "Below the mark (long liquidations):",
            *([line(x) for x in c["below"]] or ["  -"]),
        ]
    )


def main(argv: Optional[Sequence[str]] = None, client: Optional[Blockmetric] = None) -> int:
    p = argparse.ArgumentParser(description="Largest liquidation clusters of a coin's heatmap.")
    p.add_argument("coin", nargs="?", default="BTC")
    p.add_argument("--tf", default="15m", help="column interval: 1m, 5m, 15m, 1h, 4h, 12h, 1d (as your plan allows)")
    p.add_argument("--hours", type=int, default=24, help="window in hours")
    p.add_argument("--to", help="end of the window (ISO 8601), default now")
    p.add_argument("--top", type=int, default=5, help="clusters per side")
    p.add_argument("--csv", help="write the grid to this file")
    args = p.parse_args(argv)
    try:
        c = client or Blockmetric(user_agent="heatmap-example/1.0")  # BLOCKMETRIC_API_KEY (optional)
        res = c.heatmap(args.coin, tf=args.tf, hours=args.hours, to=args.to)
    except BlockmetricError as e:
        print(f"error: {e}" + (f"\n  see {e.doc_url}" if e.doc_url else ""), file=sys.stderr)
        return 1
    h = res["data"]
    print(report(h, args.top))
    if args.csv:
        with open(args.csv, "w", newline="", encoding="utf-8") as f:
            write_csv(h, f)
        print(f"\ngrid saved to {args.csv}")
    # Show the credit next to the data when you display it to others.
    print(f"\n{(res['meta'].get('attribution') or {}).get('text', 'Data by Blockmetric')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
