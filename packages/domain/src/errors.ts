/** Error codes shared by the API and the clients (FR-ERR-01). */
export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'STREAM_OFFLINE',
  'INSUFFICIENT_FUNDS',
  'RATE_LIMITED',
  'BANNED',
  'INTERNAL',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

/** A business-rule violation. Adapters map it to an HTTP status or a socket `error` event. */
export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
