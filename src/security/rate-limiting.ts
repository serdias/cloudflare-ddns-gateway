/**
 * A simple in-memory sliding-window rate limiter.
 *
 * This is an MVP mechanism. On the Cloudflare free tier, native rate
 * limiting rules can be used for stronger, edge-level protection.
 * The in-memory limiter is per-worker-isolate and is intended as a
 * first line of defense against bursts and repeated auth failures.
 */
export class RateLimiter {
  private buckets = new Map<string, number[]>();

  constructor(
    private limit: number,
    private windowMs: number,
  ) {}

  /**
   * Returns true if the request for the given key is allowed,
   * and records it. Returns false if the limit is exceeded.
   */
  allow(key: string): boolean {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    const timestamps = (this.buckets.get(key) ?? []).filter((t) => t > windowStart);
    if (timestamps.length >= this.limit) {
      this.buckets.set(key, timestamps);
      return false;
    }
    timestamps.push(now);
    this.buckets.set(key, timestamps);
    return true;
  }
}

export interface RateLimiterConfig {
  updateLimit: number;
  updateWindowMs: number;
  authLimit: number;
  authWindowMs: number;
}

export function createRateLimiters(config: RateLimiterConfig) {
  return {
    update: new RateLimiter(config.updateLimit, config.updateWindowMs),
    auth: new RateLimiter(config.authLimit, config.authWindowMs),
  };
}

/**
 * Default rate limits:
 *   - 60 update requests per minute per client IP.
 *   - 10 authentication failures per minute per client IP (stricter).
 */
export const DEFAULT_RATE_LIMITERS = createRateLimiters({
  updateLimit: 60,
  updateWindowMs: 60_000,
  authLimit: 10,
  authWindowMs: 60_000,
});
