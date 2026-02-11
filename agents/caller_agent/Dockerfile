# Voila Caller Agent Worker Dockerfile
# Build context: agents/ directory (to access shared modules)

FROM python:3.11-slim

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first for better caching
COPY caller_agent/requirements.txt /app/caller_agent/requirements.txt
RUN pip install --no-cache-dir -r /app/caller_agent/requirements.txt

# Copy agent code and shared modules
COPY caller_agent/ /app/caller_agent/
COPY shared/ /app/shared/

WORKDIR /app/caller_agent
ENV PYTHONPATH=/app
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1

# Worker mode - start command registers with LiveKit
CMD ["python", "main.py", "start"]
