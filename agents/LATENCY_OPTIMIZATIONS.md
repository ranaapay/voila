# Latency Optimizations (Feb 2026)

## Problem Analysis

Based on production logs analysis, identified three main bottlenecks:

1. **TTS First Chunk Latency:** 600-1500ms delay before first audio arrives
2. **Support Agent Slow LLM TTFT:** 1000-1200ms vs caller's 500-600ms
3. **Overall Response Times:** Support agent taking 7-12s (exceeds 2000ms target)

## Optimizations Implemented

### 1. Reduced max_tokens

**Rationale:** Shorter responses = faster generation + lower latency + more natural conversation flow

**Changes:**
- **Caller Agent:**
  - Streaming: 120 → 70 tokens
  - Non-streaming: 80 → 60 tokens
- **Support Agent:**
  - Both methods: 100 → 70 tokens

**Expected Impact:**
- 20-30% reduction in LLM generation time
- Faster TTFT (fewer tokens to plan ahead)
- More concise, natural-sounding responses

### 2. Conversation History Trimming

**Rationale:** Smaller context = faster LLM processing + lower TTFT + reduced costs

**Changes:**
- **Caller Agent:** Keep only last 6 messages (+ system prompt)
- **Support Agent:** Keep only last 7 messages (+ system prompt)

**Expected Impact:**
- 30-50% reduction in LLM TTFT (especially for support agent)
- Reduced API costs
- Context still sufficient for natural conversation flow

**Before:**
```python
for msg in self.conversation_history:
    messages.append({"role": msg["role"], "content": msg["content"]})
```

**After:**
```python
recent_history = self.conversation_history[-6:] if len(self.conversation_history) > 6 else self.conversation_history
for msg in recent_history:
    messages.append({"role": msg["role"], "content": msg["content"]})
```

### 3. Reduced Turn Cooldown

**Rationale:** Faster turn-taking = more natural conversation rhythm

**Changes:**
- Both agents: 0.5s → 0.3s cooldown before re-enabling VAD

**Expected Impact:**
- 200ms faster turn-taking
- More responsive conversation flow
- Still prevents overlap (VAD + turn manager handle coordination)

## Performance Targets (Updated)

### Expected Latency After Optimization

| Stage | Before | Target | Improvement |
|-------|--------|--------|-------------|
| **Caller Agent** |
| LLM TTFT | 500-600ms | 300-400ms | 33% faster |
| LLM Total | 700-900ms | 400-600ms | 35% faster |
| Total Response | 3500-4500ms | 2500-3500ms | 25% faster |
| **Support Agent** |
| LLM TTFT | 1000-1200ms | 500-700ms | 50% faster |
| LLM Total | 1600-2100ms | 900-1200ms | 45% faster |
| Total Response | 7000-12000ms | 4000-6000ms | 40% faster |

### Why These Optimizations Work

1. **Context Size is Key for TTFT:**
   - OpenAI models process entire context before generating first token
   - Support agent had 2x longer TTFT due to longer conversation history
   - Trimming history directly reduces TTFT

2. **max_tokens Affects Planning:**
   - Models plan ahead based on max_tokens budget
   - Lower limit = less planning overhead = faster first token
   - 70 tokens is still sufficient for natural Turkish responses

3. **Cooldown Optimization:**
   - 0.5s was conservative to prevent overlap
   - VAD + turn manager already coordinate speech
   - 0.3s is safe and 40% faster

## Deployment

Applied to both agents:
- **voila-caller-worker** (caller_agent)
- **voila-support-worker** (support_agent)

## Monitoring

Use these commands to verify improvements:

```bash
# Check LLM TTFT (should be 30-50% lower)
fly logs -a voila-caller-worker | grep "First token"
fly logs -a voila-support-worker | grep "First token"

# Check total response times (should be 25-40% lower)
fly logs -a voila-caller-worker | grep "Response Complete"
fly logs -a voila-support-worker | grep "Response Complete"

# Compare turn-level summaries
fly logs -a voila-caller-worker | grep "Latency] Turn"
```

## Rollback Plan

If response quality degrades (responses cut off mid-sentence):

1. Increase max_tokens back to 100
2. Increase history window to 10 messages
3. Redeploy

Files to revert:
- `agents/caller_agent/main.py`
- `agents/support_agent/main.py`

## Next Optimizations to Consider

1. **TTS API Pre-warming:** Reduce cold start latency
2. **Prompt Engineering:** Shorter system prompts
3. **Model Selection:** Test gpt-4o-mini for faster TTFT
4. **Connection Pooling:** HTTP keep-alive optimization
5. **Parallel Processing:** Start TTS while LLM is still streaming

## Related Documentation

- [LATENCY_LOGGING.md](./LATENCY_LOGGING.md) - How to read latency logs
- Production logs: `fly logs -a voila-caller-worker`
