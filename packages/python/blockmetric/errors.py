"""The exceptions of the SDK: :class:`BlockmetricError` and its subclasses per kind of failure (SDK 0.7.0)."""

from typing import Any, Dict, Optional, Tuple, Type


class BlockmetricError(Exception):
    """Every failure of the SDK.

    ``code`` is the API's error code (explained at ``doc_url``, the error catalogue) or a client-side one:
    ``timeout``, ``network_error``, ``invalid_response``, ``invalid_signature``, ``stream_closed``, ``config``.
    ``status`` is 0 when no HTTP response was received. ``param`` names the parameter the error is about, when the API
    names one. ``keyless`` is True when the call was made without a key (keyless public access): the message then names
    the free key.

    Since 0.7.0 every error is raised as one of the subclasses below where one fits (``except RateLimitError:``);
    ``code`` stays the exact reason and catching ``BlockmetricError`` still catches everything.
    """

    def __init__(
        self,
        code: str,
        message: str,
        status: int = 0,
        request_id: Optional[str] = None,
        doc_url: Optional[str] = None,
        retry_after: Optional[float] = None,
        param: Optional[str] = None,
        retryable: Optional[bool] = None,
        keyless: bool = False,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.request_id = request_id
        self.doc_url = doc_url
        self.retry_after = retry_after
        self.param = param
        self._retry_hint = retryable if isinstance(retryable, bool) else None
        self.keyless = keyless is True

    @property
    def is_rate_limit(self) -> bool:
        """429: per-minute, daily or stream limit."""
        return self.status == 429

    @property
    def retryable(self) -> bool:
        """Worth retrying later: rate limits, 5xx, timeouts and network errors - or what the API says in
        ``error.retryable``. A retry never fixes 400 / 401 / 403 / 404: a 4xx other than 429 is never retryable."""
        if 400 <= self.status < 500 and self.status != 429:
            return False
        if self._retry_hint is not None:
            return self._retry_hint
        return self.status == 429 or self.status >= 500 or self.code in ("timeout", "network_error")

    def __reduce__(self) -> Tuple[Any, ...]:
        # Exception pickles its args (the message only); rebuild from code and message, then restore every attribute.
        return (type(self), (self.code, self.message), dict(self.__dict__))

    def __str__(self) -> str:
        parts = [f"{self.code}: {self.message}"]
        if self.status:
            parts.insert(0, f"HTTP {self.status}")
        if self.request_id:
            parts.append(f"(request {self.request_id})")
        return " ".join(parts)

    def __repr__(self) -> str:
        return f"{type(self).__name__}(code={self.code!r}, status={self.status!r}, message={self.message!r}, request_id={self.request_id!r})"


class InvalidParamError(BlockmetricError):
    """400: a parameter is missing or invalid (``invalid_param``; ``param`` names it) or the request is malformed."""


class AuthenticationError(BlockmetricError):
    """401 ``unauthorized``: no key where one is needed, or the key is invalid, revoked or expired."""


class PermissionDeniedError(BlockmetricError):
    """403: the key may not do this (``scope_required``, ``ip_not_allowed``, ``origin_not_allowed``,
    ``source_restricted``, ``linked_account``, ``https_required``); ``plan_required`` is :class:`PlanRequiredError`."""


class PlanRequiredError(PermissionDeniedError):
    """403 ``plan_required``: the data or parameter needs a higher plan (the message names it)."""


class NotFoundError(BlockmetricError):
    """404 ``not_found``: unknown coin, wallet, path or item."""


class RateLimitError(BlockmetricError):
    """429: per-minute limit (``rate_limited``), daily limit (``daily_limit_exceeded``) or open streams
    (``stream_limit``); ``retry_after`` says how long to wait."""


class ServerError(BlockmetricError):
    """5xx: ``internal_error`` or ``service_busy``; retried by the client before it is raised."""


class NetworkError(BlockmetricError):
    """No HTTP response (``status`` 0): ``timeout`` or ``network_error``; retried by the client before it is raised."""


#: Error code -> class; codes not listed fall back to the HTTP status (:func:`error_from_code`).
ERROR_CLASSES: Dict[str, Type[BlockmetricError]] = {
    "invalid_param": InvalidParamError,
    "unauthorized": AuthenticationError,
    "scope_required": PermissionDeniedError,
    "ip_not_allowed": PermissionDeniedError,
    "origin_not_allowed": PermissionDeniedError,
    "source_restricted": PermissionDeniedError,
    "linked_account": PermissionDeniedError,
    "https_required": PermissionDeniedError,
    "plan_required": PlanRequiredError,
    "not_found": NotFoundError,
    "rate_limited": RateLimitError,
    "daily_limit_exceeded": RateLimitError,
    "stream_limit": RateLimitError,
    "internal_error": ServerError,
    "service_busy": ServerError,
    "timeout": NetworkError,
    "network_error": NetworkError,
}


def error_class(code: str, status: int = 0) -> Type[BlockmetricError]:
    """The exception class for an error code, else for the HTTP status (400, 401, 403, 404, 429, 5xx), else
    :class:`BlockmetricError`."""
    cls = ERROR_CLASSES.get(code)
    if cls is not None:
        return cls
    if status == 400:
        return InvalidParamError
    if status == 401:
        return AuthenticationError
    if status == 403:
        return PermissionDeniedError
    if status == 404:
        return NotFoundError
    if status == 429:
        return RateLimitError
    if status >= 500:
        return ServerError
    return BlockmetricError


def error_from_code(code: str, message: str, status: int = 0, **kwargs: Any) -> BlockmetricError:
    """A :class:`BlockmetricError` of the subclass that fits ``code`` (then ``status``); the other keywords as on
    :class:`BlockmetricError`."""
    return error_class(code, status)(code, message, status=status, **kwargs)


__all__ = [
    "AuthenticationError",
    "BlockmetricError",
    "ERROR_CLASSES",
    "InvalidParamError",
    "NetworkError",
    "NotFoundError",
    "PermissionDeniedError",
    "PlanRequiredError",
    "RateLimitError",
    "ServerError",
    "error_class",
    "error_from_code",
]
