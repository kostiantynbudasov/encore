import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ApiErrorBody } from '@encore/contracts';
import { DomainError } from '@encore/domain';
import type { Request, Response } from 'express';
import { CODE_BY_STATUS, INTERNAL_MESSAGE, STATUS_BY_CODE } from './errors.js';
import { REQUEST_ID_HEADER } from './request-id.middleware.js';

/** Maps any error to the uniform body `{ code, message, details?, requestId }` (FR-ERR-01). */
export function toErrorBody(
  exception: unknown,
  requestId: string,
): { status: number; body: ApiErrorBody } {
  if (exception instanceof DomainError) {
    return {
      status: STATUS_BY_CODE[exception.code],
      body: {
        code: exception.code,
        message: exception.message,
        ...(exception.details ? { details: exception.details } : {}),
        requestId,
      },
    };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    return {
      status,
      body: { code: CODE_BY_STATUS[status] ?? 'INTERNAL', message: exception.message, requestId },
    };
  }
  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    body: { code: 'INTERNAL', message: INTERNAL_MESSAGE, requestId },
  };
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const requestId = String(request.headers[REQUEST_ID_HEADER] ?? 'unknown');
    const { status, body } = toErrorBody(exception, requestId);
    // The requestId in the log line matches the one the client received (NFR-OPS-03).
    if (status >= 500) this.logger.error(exception, `requestId=${requestId}`);
    ctx.getResponse<Response>().status(status).json(body);
  }
}
