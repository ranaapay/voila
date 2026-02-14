"""
Structured logging configuration for Voila Python agents.

Usage:
    from shared.logger import get_logger

    logger = get_logger(__name__)
    logger.info("session_started", session_id="abc123", room_name="voila-test-abc123")
"""

import logging
import sys
import structlog
from structlog.types import Processor
from typing import List


def configure_logging(service_name: str = "voila-agent") -> None:
    """
    Configure structured logging with JSON output.

    Args:
        service_name: Name of the service (e.g., "voila-caller", "voila-support")
    """
    # Configure standard logging
    logging.basicConfig(
        format="%(message)s",
        stream=sys.stdout,
        level=logging.INFO,
    )

    # Build processor chain
    processors: List[Processor] = [
        structlog.stdlib.filter_by_level,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
        structlog.processors.UnicodeDecoder(),
    ]

    # Add service name to all logs
    processors.append(
        structlog.processors.CallsiteParameterAdder(
            {
                structlog.processors.CallsiteParameter.FILENAME,
                structlog.processors.CallsiteParameter.FUNC_NAME,
                structlog.processors.CallsiteParameter.LINENO,
            }
        )
    )

    # JSON output for production, console for development
    if sys.stdout.isatty():
        # Development: colored console output
        processors.append(structlog.dev.ConsoleRenderer())
    else:
        # Production: JSON output
        processors.append(structlog.processors.JSONRenderer())

    # Configure structlog
    structlog.configure(
        processors=processors,
        wrapper_class=structlog.stdlib.BoundLogger,
        context_class=dict,
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )

    # Bind service name to all loggers
    structlog.configure(
        processors=processors,
        wrapper_class=structlog.stdlib.BoundLogger,
        context_class=dict,
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )


def get_logger(name: str, **initial_values):
    """
    Get a structured logger instance.

    Args:
        name: Logger name (typically __name__)
        **initial_values: Initial context values to bind

    Returns:
        Structured logger with bound context
    """
    logger = structlog.get_logger(name)
    if initial_values:
        logger = logger.bind(**initial_values)
    return logger
