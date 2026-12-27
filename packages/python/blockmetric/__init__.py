"""Python client of the Blockmetric API: crypto derivatives data across exchanges (liquidation heatmaps from
real positions, liquidations, open interest, funding, order flow, whales). Standard library only, Python 3.9+.

    from blockmetric import Blockmetric
    client = Blockmetric()                      # no key needed: keyless access; BLOCKMETRIC_API_KEY for more
    res = client.liquidation_summary(hours=24)
    print(res["data"]["totalUsd"], res.last_response.rate_limit.remaining)

asyncio: ``AsyncBlockmetric`` (same methods, threads under the hood). Errors: ``BlockmetricError`` and its subclasses.
"""

from . import types
from ._config import (
    FREE_KEY_HISTORY_DAYS,
    FREE_KEY_PER_DAY,
    FREE_KEY_PER_MINUTE,
    KEYLESS_FOLLOW_INTERVAL,
    KEYLESS_FOLLOW_MIN_INTERVAL,
    KEYLESS_MAX_PAGES,
    KEYLESS_REQUESTS_PER_MINUTE,
    PUBLIC_HISTORY_DAYS,
    PUBLIC_PER_DAY,
    PUBLIC_PER_MINUTE,
)
from ._version import __version__
from .aio import AsyncBlockmetric
from .client import FOLLOWABLE, KEY_URL, MAX_RETRIES_CAP, PUBLIC_ACCESS_HEADER, ApiResponse, Blockmetric, LivePrices, RateLimit, ResponseInfo, RollingLimiter, TextResponse, retry_after_seconds, wait_seconds
from .errors import (
    AuthenticationError,
    BlockmetricError,
    InvalidParamError,
    NetworkError,
    NotFoundError,
    PermissionDeniedError,
    PlanRequiredError,
    RateLimitError,
    ServerError,
    error_from_code,
)
from .frames import to_frame
from .helpers import heatmap_clusters
from .sse import SseFrame, SseParser
from .types import API_VERSION, OPERATIONS
from .webhooks import DEFAULT_TOLERANCE_SEC, SIGNATURE_HEADER, construct_event, parse_signature_header, sign_webhook, verify_webhook

__all__ = [
    "API_VERSION",
    "ApiResponse",
    "AsyncBlockmetric",
    "AuthenticationError",
    "Blockmetric",
    "BlockmetricError",
    "DEFAULT_TOLERANCE_SEC",
    "FOLLOWABLE",
    "FREE_KEY_HISTORY_DAYS",
    "FREE_KEY_PER_DAY",
    "FREE_KEY_PER_MINUTE",
    "InvalidParamError",
    "KEYLESS_FOLLOW_INTERVAL",
    "KEYLESS_FOLLOW_MIN_INTERVAL",
    "KEYLESS_MAX_PAGES",
    "KEYLESS_REQUESTS_PER_MINUTE",
    "KEY_URL",
    "LivePrices",
    "MAX_RETRIES_CAP",
    "NetworkError",
    "NotFoundError",
    "OPERATIONS",
    "PUBLIC_ACCESS_HEADER",
    "PUBLIC_HISTORY_DAYS",
    "PUBLIC_PER_DAY",
    "PUBLIC_PER_MINUTE",
    "PermissionDeniedError",
    "PlanRequiredError",
    "RateLimit",
    "RateLimitError",
    "ResponseInfo",
    "RollingLimiter",
    "SIGNATURE_HEADER",
    "ServerError",
    "SseFrame",
    "SseParser",
    "TextResponse",
    "__version__",
    "construct_event",
    "error_from_code",
    "heatmap_clusters",
    "parse_signature_header",
    "retry_after_seconds",
    "sign_webhook",
    "to_frame",
    "types",
    "verify_webhook",
    "wait_seconds",
]
