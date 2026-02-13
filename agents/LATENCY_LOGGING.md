# Latency Logging Guide

## Overview
Both caller and support agents now include comprehensive latency tracking at each stage of the voice pipeline. All logs are prefixed with `[Latency/*]` for easy filtering.

## Log Format

### Pipeline Stages

Each conversation turn goes through these stages:

```
1. VAD Detection     → Speech detected
2. STT Processing    → Audio → Text
3. LLM Generation    → Text → Response Text
4. TTS Synthesis     → Text → Audio
5. Audio Publishing  → Audio → LiveKit
```

## Log Examples

### 1. VAD (Voice Activity Detection)
```
[CallerAgent] VAD: Speech started (prob=0.95)
[CallerAgent] VAD: Speech ended (2.3s, processing: 2305ms)
```
- `prob`: Detection confidence (0.0-1.0)
- `processing`: Time from detection start to end

### 2. STT (Speech-to-Text)
```
[Latency/STT] Starting transcription...
[Latency/STT] Audio prep: 15ms | Size: 147456 bytes
[Latency/STT] Sending request to Freya STT...
[Latency/STT] Network request: 234ms
[Latency/STT] Complete: 249ms | Result: 'Merhaba, pizza sipariş...'
```
**Key Metrics:**
- `Audio prep`: Time to convert raw audio to WAV format
- `Network request`: API round-trip time (includes inference)
- `Complete`: Total STT latency

### 3. LLM (Language Model)
```
[Latency/LLM] Starting stream to gpt-4o...
[Latency/LLM] First token: 123ms
[Latency/LLM] Stream complete: 456ms | Tokens: 23
```
**Key Metrics:**
- `First token` (TTFT): Time to First Token - critical for perceived latency
- `Stream complete`: Total generation time
- `Tokens`: Number of tokens generated

### 4. TTS (Text-to-Speech)
```
[Latency/TTS] Starting synthesis for: Elbette, size yardımcı...
[Latency/TTS] First audio chunk from API: 89ms
[Latency/TTS] First chunk: 89ms
[Latency/TTS] Complete: 567ms | Samples: 24000
[TTS] Streamed 12 chunks, total 48000 bytes, sample_rate=16000, duration=567ms
```
**Key Metrics:**
- `First audio chunk from API`: Time until first audio arrives from TTS API
- `First chunk`: Time until first chunk is processed and ready
- `Complete`: Total synthesis time
- `Samples`: Total audio samples generated

### 5. Complete Turn Pipeline
```
[Latency] === Turn Response Pipeline Starting ===
[Latency/LLM] Starting stream to gpt-4o...
[Latency/LLM] First token: 123ms
[Latency/LLM] Stream complete: 456ms | Tokens: 23
[Latency/TTS] Starting synthesis for: ...
[Latency/TTS] First chunk: 89ms
[Latency/TTS] Complete: 567ms | Samples: 24000
[Latency] === Response Complete: 1023ms ===
```

## Interpreting the Logs

### What to Look For

**🔍 High Latency Indicators:**
1. **STT > 500ms**: Network issues or high API load
2. **LLM TTFT > 200ms**: Model overload or poor prompt
3. **TTS First Chunk > 150ms**: Cold start or API congestion
4. **Total Response > 2000ms**: User may perceive lag

**✅ Good Performance:**
- STT: < 300ms
- LLM TTFT: < 150ms
- TTS First Chunk: < 100ms
- Total Response: < 1500ms

### Example Analysis

```
[Latency/STT] Complete: 892ms | Result: '...'  ❌ TOO SLOW
[Latency/LLM] First token: 67ms               ✅ GOOD
[Latency/TTS] First chunk: 234ms              ⚠️  SLOW
[Latency] === Response Complete: 1843ms ===   ⚠️  ACCEPTABLE
```

**Diagnosis:** STT is the bottleneck (892ms). Check:
- Network connectivity to fal.ai
- Audio quality/size
- API rate limits

## Filtering Logs

### View only latency logs:
```bash
fly logs -a voila-caller-worker | grep "\[Latency"
fly logs -a voila-support-worker | grep "\[Latency"
```

### View specific stage:
```bash
fly logs -a voila-caller-worker | grep "\[Latency/STT\]"
fly logs -a voila-caller-worker | grep "\[Latency/LLM\]"
fly logs -a voila-caller-worker | grep "\[Latency/TTS\]"
```

### View turn summaries only:
```bash
fly logs -a voila-caller-worker | grep "=== Response"
```

## Latency Breakdown by Component

### Caller Agent
```
Total Turn Latency = VAD + STT + LLM + TTS + Publish
                   ≈ 50ms + 250ms + 150ms + 500ms + 50ms
                   ≈ 1000ms (1 second)
```

### Support Agent
```
Total Turn Latency = VAD + STT + LLM + TTS + Publish
                   ≈ 50ms + 250ms + 200ms + 500ms + 50ms
                   ≈ 1050ms (1.05 seconds)
```

## Common Issues & Solutions

### 1. High STT Latency (> 500ms)
**Causes:**
- Large audio files (long speech)
- Network congestion
- API rate limiting

**Solutions:**
- Reduce `SILERO_MIN_SPEECH_DURATION` to capture shorter utterances
- Check network latency to fal.ai
- Verify API key quota

### 2. High LLM TTFT (> 300ms)
**Causes:**
- Cold start
- Complex prompt
- Model overload

**Solutions:**
- Use streaming (already enabled)
- Reduce max_tokens
- Switch to faster model (gpt-4o-mini)

### 3. High TTS Latency (> 1000ms)
**Causes:**
- Long response text
- TTS API cold start
- Network issues

**Solutions:**
- Keep responses short (already limited to 100 tokens)
- Pre-warm TTS (already implemented)
- Use sentence-level streaming (already enabled)

### 4. Overall Pipeline Slow (> 2000ms)
**Causes:**
- Cumulative delays across all stages
- Sequential processing

**Solutions:**
- Optimize each stage independently
- Ensure streaming is working (LLM → TTS overlap)
- Check for blocking operations

## Performance Monitoring

### Real-time Monitoring
```bash
# Tail logs with latency filter
fly logs -a voila-caller-worker | grep --line-buffered "\[Latency"
```

### Historical Analysis
```bash
# Get last 1000 lines and analyze
fly logs -a voila-caller-worker --lines 1000 | grep "\[Latency" > caller_latency.log
```

### Parse Metrics
```python
import re

with open('caller_latency.log') as f:
    for line in f:
        if 'Complete:' in line:
            match = re.search(r'(\d+)ms', line)
            if match:
                print(f"{line.split(']')[1].strip()}: {match.group(1)}ms")
```

## Next Steps

1. **Baseline Measurement**: Run 10 test conversations, record average latencies
2. **Identify Bottlenecks**: Find which stage consistently has highest latency
3. **Optimize**: Focus on the slowest stage first
4. **Iterate**: Measure again after changes

## Telemetry Integration

All latency data is also reported to the Voila API via the telemetry endpoint:
- `sttLatencyMs`: STT processing time
- `llmLatencyMs`: LLM generation time
- `llmTtftMs`: LLM time-to-first-token
- `ttsLatencyMs`: TTS synthesis time
- `totalResponseMs`: End-to-end response time

View in Voila dashboard for aggregated metrics across all sessions.
