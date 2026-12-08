import { NotFoundException } from '@nestjs/common';
import { DomainError } from '@encore/domain';
import { describe, expect, it } from 'vitest';
import { toErrorBody } from './http-exception.filter.js';

describe('toErrorBody', () => {
  it('[FR-ERR-01] maps a domain error to its status and uniform body', () => {
    expect(toErrorBody(new DomainError('INSUFFICIENT_FUNDS', 'Not enough coins.'), 'r1')).toEqual({
      status: 422,
      body: { code: 'INSUFFICIENT_FUNDS', message: 'Not enough coins.', requestId: 'r1' },
    });
  });

  it('[FR-ERR-01] maps framework HTTP exceptions by status', () => {
    expect(toErrorBody(new NotFoundException(), 'r2').body.code).toBe('NOT_FOUND');
  });

  it('[FR-ERR-02] hides the internals of unexpected errors', () => {
    expect(toErrorBody(new Error('db password is hunter2'), 'r3')).toEqual({
      status: 500,
      body: { code: 'INTERNAL', message: 'Something went wrong.', requestId: 'r3' },
    });
  });
});
