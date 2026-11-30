import type { Payload } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import { logger } from '../../../shared/lib/logger';

/**
 * Persistent, Atomic Rate Limiter for Inquiries backed by PostgreSQL.
 * Fully eliminates TOCTOU race conditions under high concurrency and
 * persists across application restarts and multiple worker processes.
 * Default: 5 submissions per 10 minutes per IP address.
 */

export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const MAX_INQUIRIES_PER_WINDOW = 5;

// In-memory map for unit test helpers
const localFallbackMap = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds?: number;
  currentCount: number;
  error?: 'RATE_LIMIT_STORE_UNAVAILABLE' | string;
}

export interface RateLimitOptions {
  keyPrefix?: string;
  maxAttempts?: number;
  windowMinutes?: number;
}

/**
 * Atomically checks and records an attempt in PostgreSQL.
 * Serializes concurrent requests per key using PostgreSQL transaction-level
 * advisory locks. If the database store fails, it fails closed (allowed: false)
 * with an explicit error status, preventing silent multi-process rate limit bypasses.
 */
export async function checkRateLimitPersistent(
  payload: Payload,
  ip: string,
  options: RateLimitOptions = {}
): Promise<RateLimitCheckResult> {
  const maxAttempts = options.maxAttempts ?? MAX_INQUIRIES_PER_WINDOW;
  const windowMinutes = options.windowMinutes ?? Math.ceil(RATE_LIMIT_WINDOW_MS / 60000);
  const windowSeconds = windowMinutes * 60;
  const rateKey = options.keyPrefix ? `${options.keyPrefix}${ip}` : ip;

  try {
    const drizzle = (payload.db as any)?.drizzle;
    if (!drizzle) {
      logger.error('Persistent rate limit check failed: missing database instance', { key: rateKey });
      return {
        allowed: false,
        remaining: 0,
        currentCount: maxAttempts,
        retryAfterSeconds: windowSeconds,
        error: 'RATE_LIMIT_STORE_UNAVAILABLE',
      };
    }

    const result = await drizzle.transaction(async (tx: any) => {
      // Advisory transaction-level lock per key hash serializes concurrent requests
      // for the same key while allowing different keys to execute in parallel
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${rateKey}))`);

      const countRes = await tx.execute(sql`
        SELECT count(*)::int AS count
        FROM "rate_limit_events"
        WHERE "key" = ${rateKey} AND "created_at" > now() - make_interval(mins => ${windowMinutes});
      `);

      const rawCount = countRes.rows?.[0]?.count ?? countRes[0]?.count ?? 0;
      const currentCount = Number(rawCount);

      if (currentCount >= maxAttempts) {
        return {
          allowed: false,
          remaining: 0,
          currentCount: currentCount + 1,
          retryAfterSeconds: windowSeconds,
        };
      }

      await tx.execute(sql`
        INSERT INTO "rate_limit_events" ("key", "created_at", "updated_at")
        VALUES (${rateKey}, now(), now());
      `);

      return {
        allowed: true,
        remaining: Math.max(0, maxAttempts - (currentCount + 1)),
        currentCount: currentCount + 1,
      };
    });

    return result;
  } catch (err) {
    logger.error('Persistent rate limit check failed: database store error', {
      key: rateKey,
      error: err instanceof Error ? err.message : String(err),
    });

    return {
      allowed: false,
      remaining: 0,
      currentCount: maxAttempts,
      retryAfterSeconds: windowSeconds,
      error: 'RATE_LIMIT_STORE_UNAVAILABLE',
    };
  }
}

/**
 * In-memory rate limiter helper (used as fallback or for synchronous unit checks)
 */
export function checkRateLimitInMemory(ip: string): RateLimitCheckResult {
  const now = Date.now();
  const record = localFallbackMap.get(ip);

  if (!record || now > record.resetAt) {
    localFallbackMap.set(ip, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return { allowed: true, remaining: MAX_INQUIRIES_PER_WINDOW - 1, currentCount: 1 };
  }

  if (record.count >= MAX_INQUIRIES_PER_WINDOW) {
    const retryAfterSeconds = Math.ceil((record.resetAt - now) / 1000);
    return { allowed: false, remaining: 0, retryAfterSeconds, currentCount: record.count };
  }

  record.count += 1;
  return {
    allowed: true,
    remaining: MAX_INQUIRIES_PER_WINDOW - record.count,
    currentCount: record.count,
  };
}

export function resetLocalRateLimitsForTesting(): void {
  localFallbackMap.clear();
}
