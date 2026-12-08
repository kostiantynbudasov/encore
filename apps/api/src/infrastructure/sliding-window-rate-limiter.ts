import type { Clock, RateLimit, RateLimiter } from '@encore/domain';

/**
 * Sliding-window limiter kept in memory: correct for a single API instance (ADR-002).
 * Keys whose last hit left the window are swept from time to time, so memory stays bounded.
 */
export class SlidingWindowRateLimiter implements RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private callsSinceSweep = 0;

  constructor(
    private readonly rule: RateLimit,
    private readonly clock: Clock,
    private readonly sweepEvery = 1_000,
  ) {}

  tryConsume(key: string): boolean {
    const now = this.clock.now().getTime();
    const windowStart = now - this.rule.windowMs;
    this.sweep(windowStart);

    const recent = (this.hits.get(key) ?? []).filter((t) => t > windowStart);
    const allowed = recent.length < this.rule.limit;
    if (allowed) recent.push(now);
    this.hits.set(key, recent);
    return allowed;
  }

  /** Number of keys held; exposed for tests. */
  get size(): number {
    return this.hits.size;
  }

  private sweep(windowStart: number): void {
    if (++this.callsSinceSweep < this.sweepEvery) return;
    this.callsSinceSweep = 0;
    for (const [key, times] of this.hits) {
      if ((times.at(-1) ?? 0) <= windowStart) this.hits.delete(key);
    }
  }
}
