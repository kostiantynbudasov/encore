import { afterEach, describe, expect, it, vi } from 'vitest';
import { toUserMessage } from './errors';
import { ApiError, apiGet } from './http';

const respond = (status: number, body: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );

describe('http client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('[FR-ERR-01] turns an error body into ApiError with code and requestId', async () => {
    respond(404, { code: 'NOT_FOUND', message: 'nope', requestId: 'r-1' });
    await expect(apiGet('/x')).rejects.toMatchObject({
      status: 404,
      body: { code: 'NOT_FOUND', requestId: 'r-1' },
    });
  });

  it('[FR-ERR-02][NFR-I18N-03] turns codes into catalog keys, never showing a code or a stack', () => {
    const error = (
      code: 'INTERNAL' | 'VALIDATION_ERROR',
      message: string,
      details?: Record<string, unknown>,
    ) => new ApiError({ code, message, requestId: 'r', ...(details ? { details } : {}) }, 400);
    expect(toUserMessage(error('INTERNAL', 'stack trace'))).toEqual({
      key: 'common.errors.INTERNAL',
    });
    // A known rule is translated with its limits…
    expect(
      toUserMessage(error('VALIDATION_ERROR', 'Nickname must be…', { rule: 'NICKNAME' })),
    ).toEqual({ key: 'common.validation.NICKNAME', params: { rule: 'NICKNAME' } });
    // …an unknown one keeps the server's English text for English users only.
    expect(toUserMessage(error('VALIDATION_ERROR', 'Nickname is too short.'))).toEqual({
      key: 'common.errors.VALIDATION_ERROR',
      source: 'Nickname is too short.',
    });
    expect(toUserMessage(new TypeError('x'))).toEqual({ key: 'common.errors.INTERNAL' });
  });
});
