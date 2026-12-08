import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketServer,
} from '@nestjs/websockets';
import type { JoinAck } from '@encore/contracts';
import { RealtimeGateway } from '../realtime/realtime-gateway.decorator.js';
import { type RealtimeServer, type RealtimeSocket, streamRoom } from '../realtime/rooms.js';
import { PresenceRegistry } from './presence.registry.js';
import { StreamRefDto } from './streams.dto.js';
import { StreamsService } from './streams.service.js';

/**
 * Joining and leaving a stream, and its live viewer count (FR-STREAM-03).
 * Moderators watch without being counted as viewers.
 */
@RealtimeGateway()
export class StreamsGateway implements OnGatewayDisconnect {
  @WebSocketServer() private server: RealtimeServer;

  constructor(
    private readonly streams: StreamsService,
    private readonly presence: PresenceRegistry,
  ) {}

  /** The ack tells the client it is in the room, so history fetched after it has no gap. */
  @SubscribeMessage('stream:join')
  async join(
    @ConnectedSocket() socket: RealtimeSocket,
    @MessageBody() { streamId }: StreamRefDto,
  ): Promise<JoinAck> {
    await this.streams.get(streamId);
    await socket.join(streamRoom(streamId));
    const { user } = socket.data;
    const count =
      user.role === 'viewer'
        ? this.presence.join(streamId, user.id, socket.id)
        : this.presence.count(streamId);
    this.broadcastCount(streamId, count);
    return { ok: true, viewers: count };
  }

  @SubscribeMessage('stream:leave')
  async leave(
    @ConnectedSocket() socket: RealtimeSocket,
    @MessageBody() { streamId }: StreamRefDto,
  ): Promise<void> {
    await socket.leave(streamRoom(streamId));
    this.broadcastCount(streamId, this.presence.leave(streamId, socket.data.user.id, socket.id));
  }

  handleDisconnect(socket: RealtimeSocket): void {
    const { user } = socket.data;
    if (!user) return;
    for (const { streamId, count } of this.presence.leaveAll(user.id, socket.id)) {
      this.broadcastCount(streamId, count);
    }
  }

  private broadcastCount(streamId: string, count: number): void {
    this.server.to(streamRoom(streamId)).emit('viewers:count', { streamId, count });
  }
}
