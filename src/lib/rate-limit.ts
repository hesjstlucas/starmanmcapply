/**
 * In-memory sliding-window rate limiter. Single-VPS friendly: no external
 * service, resets on restart, per-process (fine for one Node host, which is
 * this product's deployment target).
 */

interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();

// Bound memory: drop the oldest buckets when the map grows past this.
const MAX_BUCKETS = 10_000;

export interface RateLimitResult {
  ok: boolean;
  retryAfterSeconds: number;
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) {
    // Cheap cleanup: clear everything; windows rebuild within one interval.
    buckets.clear();
  }
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);

  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    buckets.set(key, bucket);
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
    };
  }

  bucket.hits.push(now);
  buckets.set(key, bucket);
  return { ok: true, retryAfterSeconds: 0 };
}

/** Limits used across the app, in one place. */
export const LIMITS = {
  submit: { limit: Number(process.env.RATE_LIMIT_SUBMITS_PER_HOUR) || 5, windowMs: 3_600_000 },
  decision: { limit: 30, windowMs: 60_000 },
  login: { limit: 10, windowMs: 900_000 },
  comment: { limit: 30, windowMs: 60_000 },
  webhookTest: { limit: 3, windowMs: 60_000 },
} as const;
