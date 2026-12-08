import type { ErrorCode } from '@encore/contracts';
import { DomainError, VALIDATION_RULES, type ValidationRule } from '@encore/domain';
import type { UserMessage } from '@encore/i18n';
import { ApiError } from './http';

const isRule = (value: unknown): value is ValidationRule =>
  VALIDATION_RULES.includes(value as ValidationRule);

/**
 * FR-ERR-02, ADR-005: every error becomes a translatable message; codes never reach the UI.
 * A validation error with a known `details.rule` is translated with its limits. Any other
 * validation error keeps the server's English text for English users, and falls back to a
 * generic translated sentence in other languages.
 */
export function messageFor(
  code: ErrorCode,
  server?: { message?: string; details?: Record<string, unknown> },
): UserMessage {
  if (code === 'VALIDATION_ERROR') {
    const rule = server?.details?.rule;
    if (isRule(rule)) return { key: `common.validation.${rule}`, params: server?.details };
    return { key: 'common.errors.VALIDATION_ERROR', source: server?.message };
  }
  return { key: `common.errors.${code}` };
}

/** Any thrown value → a message for the user. */
export function toUserMessage(error: unknown): UserMessage {
  if (error instanceof ApiError) return messageFor(error.body.code, error.body);
  if (error instanceof DomainError) return messageFor(error.code, error);
  return messageFor('INTERNAL');
}
