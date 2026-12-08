import {
  BAN_MINUTES_MAX,
  BAN_MINUTES_MIN,
  MESSAGE_MAX_LENGTH,
  NICKNAME_PATTERN,
} from './constants.js';
import { DomainError } from './errors.js';

export const NICKNAME_RULE = '3–20 characters: latin letters, digits or underscore.';

/**
 * Which input rule a VALIDATION_ERROR broke, sent in `details.rule` with the rule's limits.
 * Clients translate by rule (ADR-005); the English `message` stays for logs and API users.
 */
export const VALIDATION_RULES = [
  'NICKNAME',
  'MESSAGE_EMPTY',
  'MESSAGE_TOO_LONG',
  'BAN_MINUTES',
] as const;
export type ValidationRule = (typeof VALIDATION_RULES)[number];

const invalid = (rule: ValidationRule, message: string, limits: Record<string, number> = {}) =>
  new DomainError('VALIDATION_ERROR', message, { rule, ...limits });

export function isValidNickname(nickname: string): boolean {
  return NICKNAME_PATTERN.test(nickname);
}

export function assertNickname(nickname: string): void {
  if (!isValidNickname(nickname)) {
    throw invalid('NICKNAME', `Nickname must be ${NICKNAME_RULE}`);
  }
}

/** Returns the trimmed text or throws VALIDATION_ERROR (FR-CHAT-03). */
export function normalizeMessageText(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    throw invalid('MESSAGE_EMPTY', 'Message cannot be empty.');
  }
  if (trimmed.length > MESSAGE_MAX_LENGTH) {
    throw invalid('MESSAGE_TOO_LONG', `Message is longer than ${MESSAGE_MAX_LENGTH} characters.`, {
      max: MESSAGE_MAX_LENGTH,
    });
  }
  return trimmed;
}

export function assertBanMinutes(minutes: number): void {
  if (!Number.isInteger(minutes) || minutes < BAN_MINUTES_MIN || minutes > BAN_MINUTES_MAX) {
    throw invalid(
      'BAN_MINUTES',
      `Ban must be a whole number of minutes from ${BAN_MINUTES_MIN} to ${BAN_MINUTES_MAX}.`,
      { min: BAN_MINUTES_MIN, max: BAN_MINUTES_MAX },
    );
  }
}
