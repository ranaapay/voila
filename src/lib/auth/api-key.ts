/**
 * Validates API key for protected endpoints.
 * Supports both Authorization: Bearer <key> and X-API-Key headers.
 * If INGEST_API_KEY is not configured, authentication is skipped (development mode).
 */
export function validateApiKey(request: Request): boolean {
  const apiKey = process.env.INGEST_API_KEY;

  // Skip auth in development if no key configured
  if (!apiKey) return true;

  const providedKey =
    request.headers.get("Authorization")?.replace("Bearer ", "") ||
    request.headers.get("X-API-Key");

  if (!providedKey) return false;
  return providedKey === apiKey;
}
