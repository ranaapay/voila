interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
}

function isRetryableError(error: unknown): boolean {
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    // Non-retryable: auth errors, invalid model
    if (msg.includes("401") || msg.includes("403") || msg.includes("unauthorized")) return false;
    if (msg.includes("404") || msg.includes("model not found")) return false;
    // Retryable: rate limits, server errors, timeouts
    if (msg.includes("429") || msg.includes("rate limit")) return true;
    if (msg.includes("500") || msg.includes("502") || msg.includes("503")) return true;
    if (msg.includes("timeout") || msg.includes("network")) return true;
  }
  return true; // Default to retry for unknown errors
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const { maxRetries = 3, baseDelayMs = 1000 } = options;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === maxRetries - 1) throw error;
      if (!isRetryableError(error)) throw error;

      const delay = baseDelayMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw new Error("Unreachable");
}
