"""pandas helper (SDK 0.6.2): an API response as a DataFrame. pandas is optional; it is imported when the helper is called."""

from typing import Any, Iterable, List, Mapping, Optional, Sequence

# Row lists inside ``data`` of the endpoints that wrap them, in the order they are tried.
ROW_KEYS = ("candles", "points", "rows", "series", "byCoin", "byVenue", "events", "items")
# Columns that hold an ISO 8601 UTC time and are parsed to timezone-aware timestamps.
TIME_COLUMNS = ("t", "ts", "time", "updatedAt", "firstSeen", "lastSeen", "openedAt", "closedAt", "date")


def rows_of(res: Any, rows: Optional[str] = None) -> List[Mapping[str, Any]]:
    """The row list of a response: ``res["data"]`` when it is a list, else the list under ``rows`` (or the first of
    ROW_KEYS that holds one). Also takes a plain list of rows. Raises ValueError when there is no row list."""
    data = res["data"] if isinstance(res, Mapping) and "data" in res else res
    if isinstance(data, Mapping):
        if rows is not None:
            found = data.get(rows)
            if not isinstance(found, list):
                raise ValueError(f'data has no list "{rows}"; lists: {", ".join(k for k, v in data.items() if isinstance(v, list)) or "none"}')
            return found
        for key in ROW_KEYS:
            if isinstance(data.get(key), list):
                return data[key]
        lists = [k for k, v in data.items() if isinstance(v, list) and (not v or isinstance(v[0], Mapping))]
        if len(lists) == 1:
            return data[lists[0]]
        raise ValueError(f'data holds no single row list; pass rows="<name>" ({", ".join(lists) or "no list in data"})')
    if isinstance(data, list):
        return data
    raise ValueError("no rows: pass an API response, its data, or a list of rows")


def to_frame(res: Any, rows: Optional[str] = None, *, parse_times: bool = True, time_columns: Sequence[str] = TIME_COLUMNS, index: Optional[str] = None) -> Any:
    """An API response as a ``pandas.DataFrame``: one line per row, nested objects as columns joined with ``_``
    (``hl_longUsd``, ``byVenue_hyperliquid_fundingApr``), ISO times as UTC timestamps.

        df = to_frame(client.candles("BTC", tf="1h", limit=500))          # data.candles
        df = to_frame(client.market_history("BTC", venue="bybit"), index="t")
        df = to_frame(client.liquidations(coin="BTC", limit=1000))        # data is the list

    ``rows`` names the list inside ``data`` when there are several; ``index`` sets a column as the index. Needs pandas
    (``pip install "blockmetric[pandas]"``); the SDK itself stays standard library only."""
    try:
        import pandas as pd  # type: ignore[import-not-found]
    except ImportError as e:  # pragma: no cover - depends on the environment
        raise ImportError('to_frame() needs pandas: pip install "blockmetric[pandas]" (or pip install pandas)') from e
    data = rows_of(res, rows)
    df = pd.json_normalize(list(data), sep="_") if data else pd.DataFrame()
    if parse_times:
        for col in _time_columns(df.columns, time_columns):
            if df[col].dtype == object or str(df[col].dtype).startswith(("str", "string")):
                parsed = pd.to_datetime(df[col], utc=True, errors="coerce")
                # Only when every present value is a time: a column that merely shares the name stays as it is.
                if parsed.notna().sum() == df[col].notna().sum():
                    df[col] = parsed
    if index is not None and index in df.columns:
        df = df.set_index(index)
    return df


def _time_columns(columns: Iterable[str], names: Sequence[str]) -> List[str]:
    wanted = set(names)
    return [c for c in columns if c in wanted or c.rsplit("_", 1)[-1] in wanted]
