import { type ArgumentsHost, Catch, type ExceptionFilter, Logger } from '@nestjs/common';
import type { SocketErrorPayload } from '@encore/contracts';
import { DomainError } from '@encore/domain';
import { INTERNAL_MESSAGE } from '../common/errors.js';
import type { RealtimeSocket } from './rooms.js';

function readClientId(data: unknown): string | undefined {
  const value = (data as { clientId?: unknown } | null)?.clientId;
  return typeof value === 'string' && value.length <= 64 ? value : undefined;
}

export function toSocketError(exception: unknown, clientId?: string): SocketErrorPayload {
  const base: SocketErrorPayload =
    exception instanceof DomainError
      ? {
          code: exception.code,
          message: exception.message,
          ...(exception.details ? { details: exception.details } : {}),
        }
      : { code: 'INTERNAL', message: INTERNAL_MESSAGE };
  return clientId ? { ...base, clientId } : base;
}

/**
 * FR-ERR-01 for sockets. An event with an acknowledgement gets `{ ok: false, error }` in the
 * ack; any other event gets an `error` event that carries the action's `clientId`, so the
 * client can roll back exactly that optimistic item.
 */
@Catch()
export class WsExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Realtime');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ws = host.switchToWs();
    const error = toSocketError(exception, readClientId(ws.getData()));
    if (!(exception instanceof DomainError)) this.logger.error(exception);

    // Nest calls handlers with (socket, data, ack?, pattern).
    const ack: unknown = host.getArgs()[2];
    if (typeof ack === 'function') ack({ ok: false, error });
    else ws.getClient<RealtimeSocket>().emit('error', error);
  }
}
