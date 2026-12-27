# Generated from the Blockmetric OpenAPI document at release time. Do not edit by hand.
"""Default base URL: the production URL in a published package, None in a build from the source tree (set BLOCKMETRIC_BASE_URL)."""

from typing import Optional

DEFAULT_BASE_URL: Optional[str] = "https://api.blockmetric.io/v1"

# Keyless access (no key, header X-Blockmetric-Access: public): the server's limits per client address and its
# history window in days.
PUBLIC_PER_MINUTE = 10
PUBLIC_PER_DAY = 25
PUBLIC_HISTORY_DAYS = 1
# What a free personal key gets instead (plan Free).
FREE_KEY_PER_MINUTE = 60
FREE_KEY_PER_DAY = 1000
FREE_KEY_HISTORY_DAYS = 90
# Client defaults without a key: requests per minute of the limiter (one under the server's window), page cap of
# pages() / paginate(), poll interval of follow() in seconds.
KEYLESS_REQUESTS_PER_MINUTE = 9
KEYLESS_MAX_PAGES = 5
KEYLESS_FOLLOW_INTERVAL = 60
KEYLESS_FOLLOW_MIN_INTERVAL = 30
