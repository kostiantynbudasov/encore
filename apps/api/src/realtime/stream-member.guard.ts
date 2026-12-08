import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { DomainError } from '@encore/domain';
import { type RealtimeSocket, streamRoom } from './rooms.js';

/** Chat and gift events are accepted only from sockets that joined the stream first. */
@Injectable()
export class StreamMemberGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const ws = context.switchToWs();
    const streamId = (ws.getData<{ streamId?: unknown } | null>() ?? {}).streamId;
    const socket = ws.getClient<RealtimeSocket>();
    if (typeof streamId !== 'string' || !socket.rooms.has(streamRoom(streamId))) {
      throw new DomainError('FORBIDDEN', 'Join the stream first.');
    }
    return true;
  }
}
