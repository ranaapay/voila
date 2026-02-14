"""Structured logging for Voila agents."""

import logging
import json
import time
import sys


class StructuredFormatter(logging.Formatter):
    """JSON-line structured log formatter."""

    def __init__(self, service_name: str = "voila"):
        super().__init__()
        self.service_name = service_name

    def format(self, record: logging.LogRecord) -> str:
        log_entry = {
            "ts": time.time(),
            "level": record.levelname.lower(),
            "service": self.service_name,
            "msg": record.getMessage(),
        }

        # Add any extra kwargs passed via logger.info("msg", key=val, ...)
        if hasattr(record, "_extra"):
            log_entry.update(record._extra)

        return json.dumps(log_entry)


class StructuredLogger:
    """Logger that accepts keyword arguments as structured fields."""

    def __init__(self, logger: logging.Logger):
        self._logger = logger

    def _log(self, level: int, msg: str, **kwargs):
        record = self._logger.makeRecord(
            self._logger.name, level, "(unknown)", 0, msg, (), None
        )
        record._extra = kwargs
        self._logger.handle(record)

    def info(self, msg: str, **kwargs):
        self._log(logging.INFO, msg, **kwargs)

    def warn(self, msg: str, **kwargs):
        self._log(logging.WARNING, msg, **kwargs)

    def error(self, msg: str, **kwargs):
        self._log(logging.ERROR, msg, **kwargs)

    def debug(self, msg: str, **kwargs):
        self._log(logging.DEBUG, msg, **kwargs)


_service_name = "voila"


def configure_logging(service_name: str = "voila", level: int = logging.INFO):
    """Configure structured JSON logging for the agent."""
    global _service_name
    _service_name = service_name

    handler = logging.StreamHandler(sys.stderr)
    handler.setFormatter(StructuredFormatter(service_name=service_name))

    root = logging.getLogger()
    root.setLevel(level)
    # Remove existing handlers to avoid duplicate output
    root.handlers.clear()
    root.addHandler(handler)


def get_logger(name: str) -> StructuredLogger:
    """Get a structured logger for the given module name."""
    return StructuredLogger(logging.getLogger(name))
