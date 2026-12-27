"""Incremental Server-Sent Events parser (https://html.spec.whatwg.org/multipage/server-sent-events.html)."""

from dataclasses import dataclass, field
from typing import List, Optional


@dataclass
class SseFrame:
    """One complete event: ``event`` name ("message" when none was sent), ``data`` (lines joined), ``id``, ``retry`` (ms)."""

    event: str
    data: str
    id: Optional[str] = None
    retry: Optional[int] = None


@dataclass
class SseParser:
    """Feed decoded lines (with or without their line ending); get complete frames back.

    Comments (``: ping``) are ignored, multi-line ``data:`` is joined with newlines.
    """

    _event: str = ""
    _data: List[str] = field(default_factory=list)
    _id: Optional[str] = None
    _retry: Optional[int] = None

    def feed_line(self, line: str) -> Optional[SseFrame]:
        """Feeds one line; returns the frame it completes (on the empty line), else None."""
        line = line.rstrip("\r\n")
        if line == "":
            emit = bool(self._data) or self._retry is not None
            frame = SseFrame(event=self._event or "message", data="\n".join(self._data), id=self._id, retry=self._retry)
            self._event, self._data, self._id, self._retry = "", [], None, None
            return frame if emit else None
        if line.startswith(":"):
            return None
        name, sep, value = line.partition(":")
        if sep and value.startswith(" "):
            value = value[1:]
        if name == "event":
            self._event = value
        elif name == "data":
            self._data.append(value)
        elif name == "id" and "\0" not in value:
            self._id = value
        elif name == "retry" and value.isdigit():
            self._retry = int(value)
        return None

    def feed(self, text: str) -> List[SseFrame]:
        """Feed a chunk containing complete lines (a trailing partial line is treated as complete)."""
        out = []
        for line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
            frame = self.feed_line(line)
            if frame:
                out.append(frame)
        return out
