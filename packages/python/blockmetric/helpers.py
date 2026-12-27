"""Small helpers on top of API responses."""

from typing import Any, Dict, List, Mapping, Optional


def heatmap_clusters(heatmap: Mapping[str, Any], top: int = 5, column: Optional[int] = None) -> Optional[Dict[str, Any]]:
    """The largest liquidation clusters of one heatmap column (default: the newest one with a snapshot), split by side
    of the mark - what an alert bot or a chart label needs from the ``cells`` grid of ``GET /heatmap/{coin}``.

    ``heatmap`` is ``res["data"]`` of :meth:`Blockmetric.heatmap`. Returns ``None`` for a heatmap without columns, else
    ``{"time", "mark", "longUsd", "shortUsd", "above": [...], "below": [...]}``; each cluster is
    ``{"price", "usd", "longUsd", "shortUsd", "distance", "side"}`` with ``distance`` as a signed fraction of the mark
    (0.02 = 2 % above), largest first.
    """
    times: List[str] = list(heatmap.get("times") or [])
    prices: List[float] = list(heatmap.get("prices") or [])
    long_cells = heatmap.get("longCells") or []
    short_cells = heatmap.get("shortCells") or []
    marks = heatmap.get("mark") or []
    has_snapshot = heatmap.get("hasSnapshot")
    top = max(1, int(top))
    col = len(times) - 1 if column is None else column
    if column is None and has_snapshot:
        while col >= 0 and col < len(has_snapshot) and has_snapshot[col] is False:
            col -= 1
    if col < 0 or col >= len(times):
        return None
    mark: Optional[float] = None
    i = col
    while mark is None and i >= 0:
        mark = marks[i] if i < len(marks) else None
        i -= 1

    def cell(grid: Any, r: int) -> float:
        row = grid[col] if col < len(grid) else []
        return float(row[r]) if r < len(row) and row[r] is not None else 0.0

    rows = []
    for r, price in enumerate(prices):
        long_usd, short_usd = cell(long_cells, r), cell(short_cells, r)
        if long_usd + short_usd <= 0:
            continue
        rows.append(
            {
                "price": price,
                "usd": long_usd + short_usd,
                "longUsd": long_usd,
                "shortUsd": short_usd,
                "distance": (price - mark) / mark if mark else None,
                "side": "short" if short_usd > long_usd else "long",
            }
        )

    def largest(xs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        return sorted(xs, key=lambda x: x["usd"], reverse=True)[:top]

    return {
        "time": times[col],
        "mark": mark,
        "longUsd": sum(r["longUsd"] for r in rows),
        "shortUsd": sum(r["shortUsd"] for r in rows),
        "above": largest([r for r in rows if r["price"] >= mark]) if mark else [],
        "below": largest([r for r in rows if r["price"] < mark]) if mark else largest(rows),
    }


__all__ = ["heatmap_clusters"]
