"""``python -m blockmetric``: a thin command line on top of the client (SDK 0.6.2). Standard library only.

    python -m blockmetric status
    python -m blockmetric whoami
    python -m blockmetric liquidations --coin BTC --limit 5
    python -m blockmetric history BTC --venue bybit --limit 24 --format csv
    python -m blockmetric call screener limit=5 sort=funding

Works without a key (keyless access with its limits); BLOCKMETRIC_API_KEY or --key uses your key.
"""

import argparse
import json
import sys
from typing import Any, Dict, List, Optional, Sequence

from ._version import __version__
from .client import Blockmetric
from .errors import BlockmetricError
from .types import OPERATIONS

# command -> (operation, positional path parameter or None, options: flag -> API parameter)
COMMANDS: Dict[str, Any] = {
    "liquidations": ("liquidations", None, {"coin": "coin", "venue": "venue", "side": "side", "limit": "limit", "since-minutes": "sinceMinutes", "from": "from", "to": "to", "min-usd": "minUsd"}),
    "summary": ("liquidation_summary", None, {"coin": "coin", "hours": "hours"}),
    "markets": ("markets", None, {"venue": "venue", "coin": "coin", "limit": "limit"}),
    "funding": ("funding", None, {"coin": "coin", "limit": "limit"}),
    "long-short": ("long_short", None, {"coin": "coin", "limit": "limit"}),
    "candles": ("candles", "coin", {"tf": "tf", "limit": "limit", "from": "from", "to": "to"}),
    "history": ("market_history", "coin", {"venue": "venue", "tf": "tf", "limit": "limit", "from": "from", "to": "to"}),
    "coins": ("coins", None, {"coin": "coin", "limit": "limit"}),
}


def _parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="python -m blockmetric", description="Blockmetric API from the command line. Works without a key; BLOCKMETRIC_API_KEY or --key uses yours.")
    p.add_argument("--version", action="version", version=f"blockmetric {__version__}")
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--key", help="API key (default: BLOCKMETRIC_API_KEY, else keyless access)")
    common.add_argument("--base-url", help="API base URL (default: BLOCKMETRIC_BASE_URL, else the SDK's own)")
    common.add_argument("--format", choices=("json", "csv", "ndjson"), default="json", help="json (default) prints data; csv and ndjson print the rows of a row list")
    common.add_argument("--fields", help="comma-separated fields of every row (row lists)")
    common.add_argument("--meta", action="store_true", help="json: print the whole envelope { data, meta } instead of data")
    sub = p.add_subparsers(dest="command", metavar="command")
    sub.add_parser("status", parents=[common], help="API status and data freshness (no key, not counted)")
    sub.add_parser("whoami", parents=[common], help="the key or keyless access in use, its plan, limits and usage today")
    for name, (op, positional, options) in COMMANDS.items():
        s = sub.add_parser(name, parents=[common], help=f"GET {OPERATIONS[op]['path']}")
        if positional:
            s.add_argument(positional, help="coin, e.g. BTC")
        for flag in options:
            s.add_argument(f"--{flag}")
    c = sub.add_parser("call", parents=[common], help="any operation by its SDK name with key=value parameters, e.g. call screener limit=5")
    c.add_argument("operation", help=f"one of: {', '.join(sorted(OPERATIONS))}")
    c.add_argument("params", nargs="*", metavar="key=value", help="query and path parameters")
    return p


def _client(args: argparse.Namespace) -> Blockmetric:
    kwargs: Dict[str, Any] = {}
    if args.key:
        kwargs["api_key"] = args.key
    if args.base_url:
        kwargs["base_url"] = args.base_url
    return Blockmetric(**kwargs)


def _run(args: argparse.Namespace, out: Any) -> int:
    client = _client(args)
    if args.command == "status":
        res: Any = client.status()
    elif args.command == "whoami":
        res = client.me()
    else:
        path: Dict[str, str] = {}
        params: Dict[str, Any] = {}
        if args.command == "call":
            op = args.operation
            if op not in OPERATIONS:
                raise SystemExit(f"Unknown operation {op!r}. Operations: {', '.join(sorted(OPERATIONS))}")
            for item in args.params:
                if "=" not in item:
                    raise SystemExit(f"Parameters are key=value, got {item!r}")
                k, v = item.split("=", 1)
                if k in OPERATIONS[op]["path_params"]:
                    path[k] = v
                else:
                    params[k] = v
        else:
            op, positional, options = COMMANDS[args.command]
            if positional:
                path[positional] = getattr(args, positional)
            for flag, api_name in options.items():
                v = getattr(args, flag.replace("-", "_"))
                if v is not None:
                    params[api_name] = v
        if args.fields:
            params["fields"] = args.fields
        if args.format != "json":
            out.write(client.text(op, path=path or None, format=args.format, **params))
            return 0
        res = client.call(op, path=path or None, **params)
    out.write(json.dumps(res if args.meta else res.get("data", res), indent=2) + "\n")
    return 0


def main(argv: Optional[Sequence[str]] = None, out: Any = None) -> int:
    parser = _parser()
    args = parser.parse_args(list(argv) if argv is not None else None)
    if not args.command:
        parser.print_help(out or sys.stdout)
        return 0
    try:
        return _run(args, out or sys.stdout)
    except BlockmetricError as e:
        sys.stderr.write(f"{e}\n")
        return 1
    except (TypeError, ValueError) as e:
        sys.stderr.write(f"{e}\n")
        return 2


def _names() -> List[str]:  # the commands, for the README and the tests
    return ["status", "whoami", *COMMANDS, "call"]
