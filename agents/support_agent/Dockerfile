# Voila Support Agent Worker Dockerfile
# Build context: agents/ directory (to access shared modules from caller_agent)

FROM python:3.11-slim

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first for better caching
COPY support_agent/requirements.txt /app/support_agent/requirements.txt
COPY caller_agent/requirements.txt /app/caller_agent/requirements.txt

# Install support agent dependencies
RUN pip install --no-cache-dir -r /app/support_agent/requirements.txt

# Install caller agent dependencies (needed for shared tts_falai module)
RUN pip install --no-cache-dir -r /app/caller_agent/requirements.txt

# Copy agent code and shared modules
COPY support_agent/ /app/support_agent/
COPY caller_agent/ /app/caller_agent/
COPY shared/ /app/shared/

WORKDIR /app/support_agent
ENV PYTHONPATH=/app
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1

# Worker mode - start command registers with LiveKit
CMD ["python", "main.py", "start"]
