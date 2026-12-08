import { describe, expect, it } from 'vitest';
import { DomainError } from './errors.js';
import {
  assertBanMinutes,
  assertNickname,
  isValidNickname,
  normalizeMessageText,
} from './validation.js';

describe('validation', () => {
  it('[FR-AUTH-01] accepts 3–20 latin letters, digits and underscores', () => {
    expect(isValidNickname('alice_01')).toBe(true);
    expect(isValidNickname('ab')).toBe(false);
    expect(isValidNickname('a'.repeat(21))).toBe(false);
    expect(isValidNickname('al ice')).toBe(false);
    expect(isValidNickname('алиса')).toBe(false);
  });

  it('[FR-CHAT-03] trims messages and rejects empty or over-long ones', () => {
    expect(normalizeMessageText('  hi  ')).toBe('hi');
    expect(() => normalizeMessageText('   ')).toThrow(DomainError);
    expect(() => normalizeMessageText('x'.repeat(301))).toThrow(/300/);
    expect(normalizeMessageText('x'.repeat(300))).toHaveLength(300);
  });

  it('[FR-MOD-03] allows bans of 1–1440 whole minutes', () => {
    expect(() => assertBanMinutes(1)).not.toThrow();
    expect(() => assertBanMinutes(1440)).not.toThrow();
    expect(() => assertBanMinutes(0)).toThrow(DomainError);
    expect(() => assertBanMinutes(1441)).toThrow(DomainError);
    expect(() => assertBanMinutes(1.5)).toThrow(DomainError);
  });

  it('[NFR-I18N-03] names the broken rule and its limits, so clients can translate the error', () => {
    const details = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return e instanceof DomainError ? e.details : undefined;
      }
    };
    expect(details(() => assertNickname('x'))).toEqual({ rule: 'NICKNAME' });
    expect(details(() => normalizeMessageText(' '))).toEqual({ rule: 'MESSAGE_EMPTY' });
    expect(details(() => normalizeMessageText('x'.repeat(301)))).toEqual({
      rule: 'MESSAGE_TOO_LONG',
      max: 300,
    });
    expect(details(() => assertBanMinutes(0))).toEqual({ rule: 'BAN_MINUTES', min: 1, max: 1440 });
  });
});
