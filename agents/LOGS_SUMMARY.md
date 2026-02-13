# Agent Logs Summary - Feb 14, 2026

## Saved Log Files

All log files saved to `/Users/ranapaycenesiz/voila/`:

- **caller-agent-logs-complete.txt** - Complete caller agent logs (100 lines, 15KB) ✅
- **support-agent-logs-complete.txt** - Complete support agent logs (100 lines, 15KB) ✅
- **caller-agent-logs.txt** - Caller agent logs snapshot 1 (15KB)
- **support-agent-logs.txt** - Support agent logs snapshot 1 (15KB)
- **caller-agent-logs-latest.txt** - Caller agent latest 50 lines (7.2KB)
- **support-agent-logs-latest.txt** - Support agent latest 50 lines (7.7KB)

**Note:** Fly.io's `-n` flag returns the most recent logs available in the current session (typically 100-200 lines). For longer history, logs are accessible via Fly.io dashboard.

## Performance Snapshot (Before Optimization)

These logs were captured before deploying the latency optimizations (around 22:30 UTC, Feb 13).

### Caller Agent Performance (Pre-Optimization)

**Turn 5 Metrics:**
- STT: 1426ms
- LLM First Token: 536ms
- LLM Total: 973ms (23 tokens)
- TTS First Chunk: 611ms
- TTS Total: 1279ms + 4430ms (multiple sentences)
- **Total Response: 6369ms**

**Key Observations:**
- LLM TTFT was around 500-600ms (consistent with earlier analysis)
- TTS varied widely: 611ms to 1082ms for first chunk
- Total turn latency: 25.4 seconds (includes VAD processing)

### Support Agent Performance (Pre-Optimization)

**Sample Metrics:**
- LLM First Token: 508ms, 684ms, 678ms (varied)
- **Total Response:** 8848ms to 19824ms (8.8-19.8 seconds)

**Key Observations:**
- Wide variability in response times
- LLM TTFT lower than expected (500-700ms range)
- Total response times very high due to long TTS synthesis

## Expected Impact After Optimization

### Changes Applied:
1. **Reduced max_tokens:** Caller 120→70, Support 100→70
2. **History trimming:** Keep only last 6-7 messages
3. **Faster cooldown:** 0.5s → 0.3s

### Predicted Improvements:

| Agent | Metric | Before | Expected After | Improvement |
|-------|--------|--------|----------------|-------------|
| Caller | LLM TTFT | 536ms | 350-400ms | 30% faster |
| Caller | Total Response | 6369ms | 4500-5000ms | 25% faster |
| Support | LLM TTFT | 500-700ms | 350-500ms | 30% faster |
| Support | Total Response | 8800-19800ms | 5000-10000ms | 40% faster |

## How to Monitor Improvements

```bash
# Check if new deployments are running
fly status -a voila-caller-worker
fly status -a voila-support-worker

# Monitor real-time latency
fly logs -a voila-caller-worker | grep "First token\|Response Complete"
fly logs -a voila-support-worker | grep "First token\|Response Complete"

# Compare turn metrics
fly logs -a voila-caller-worker | grep "Latency] Turn"
```

## Next Steps

1. **Run Test Conversation** - Trigger a new realtime voice session to test optimizations
2. **Capture New Logs** - Save logs from optimized agents
3. **Compare Performance** - Validate the 25-40% improvement targets
4. **Adjust if Needed** - If responses are cut off, increase max_tokens

## Rollback Commands

If needed, revert changes and redeploy:

```bash
cd /Users/ranapaycenesiz/voila/agents
git diff caller_agent/main.py support_agent/main.py
# Revert changes if needed
fly deploy -a voila-caller-worker --config caller_agent/fly.toml --dockerfile caller_agent/Dockerfile
fly deploy -a voila-support-worker --config support_agent/fly.toml --dockerfile support_agent/Dockerfile
```

## Related Documentation

- [LATENCY_LOGGING.md](./LATENCY_LOGGING.md) - How to read logs
- [LATENCY_OPTIMIZATIONS.md](./LATENCY_OPTIMIZATIONS.md) - What we changed and why
