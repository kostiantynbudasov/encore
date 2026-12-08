import { CHAT_RATE_LIMIT, GIFT_RATE_LIMIT, type Clock } from '@encore/domain';
import { describe, expect, it } from 'vitest';
import { SlidingWindowRateLimiter } from './sliding-window-rate-limiter.js';

class TestClock implements Clock {
  private ms = Date.UTC(2026, 11, 1, 12);
  now(): Date {
    return new Date(this.ms);
  }
  advance(ms: number): void {
    this.ms += ms;
  }
}

describe('SlidingWindowRateLimiter', () => {
  it('[FR-CHAT-04] allows 5 messages per 10 s per user and rejects the 6th', () => {
    const clock = new TestClock();
    const limiter = new SlidingWindowRateLimiter(CHAT_RATE_LIMIT, clock);
    for (let i = 0; i < 5; i++) expect(limiter.tryConsume('alice')).toBe(true);
    expect(limiter.tryConsume('alice')).toBe(false);
    expect(limiter.tryConsume('bob')).toBe(true);
    clock.advance(10_001);
    expect(limiter.tryConsume('alice')).toBe(true);
  });

  it('[FR-GIFT-06] allows one gift per second', () => {
    const clock = new TestClock();
    const limiter = new SlidingWindowRateLimiter(GIFT_RATE_LIMIT, clock);
    expect(limiter.tryConsume('alice')).toBe(true);
    clock.advance(500);
    expect(limiter.tryConsume('alice')).toBe(false);
    clock.advance(501);
    expect(limiter.tryConsume('alice')).toBe(true);
  });

  it('forgets users whose hits left the window', () => {
    const clock = new TestClock();
    const limiter = new SlidingWindowRateLimiter(GIFT_RATE_LIMIT, clock, 3);
    limiter.tryConsume('alice');
    limiter.tryConsume('bob');
    clock.advance(1_001);
    limiter.tryConsume('carol');
    expect(limiter.size).toBe(1);
  });
});
