import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketServer,
} from '@nestjs/websockets';
import { RealtimeGateway } from '../realtime/realtime-gateway.decorator.js';
import {
  type RealtimeServer,
  type RealtimeSocket,
  streamRoom,
  userRoom,
} from '../realtime/rooms.js';
import { BanUserDto, DeleteMessageDto } from './moderation.dto.js';
import { ModerationService } from './moderation.service.js';

/** Moderation actions. The use cases check the role, so a viewer socket gets FORBIDDEN (NFR-SEC-02). */
@RealtimeGateway()
export class ModerationGateway {
  @WebSocketServer() private server: RealtimeServer;

  constructor(private readonly moderation: ModerationService) {}

  /** FR-MOD-02: the message disappears for everyone in its stream. */
  @SubscribeMessage('mod:delete')
  async deleteMessage(
    @ConnectedSocket() socket: RealtimeSocket,
    @MessageBody() { messageId }: DeleteMessageDto,
  ): Promise<void> {
    const { streamId } = await this.moderation.deleteMessage(socket.data.user.id, messageId);
    this.server.to(streamRoom(streamId)).emit('chat:deleted', { streamId, messageId });
  }

  /** FR-MOD-03: every tab of the banned user locks at once; the moderator's tabs get it as confirmation. */
  @SubscribeMessage('mod:ban')
  async ban(
    @ConnectedSocket() socket: RealtimeSocket,
    @MessageBody() { userId, minutes }: BanUserDto,
  ): Promise<void> {
    const moderatorId = socket.data.user.id;
    const { bannedUntil } = await this.moderation.ban(moderatorId, userId, minutes);
    this.server
      .to([userRoom(userId), userRoom(moderatorId)])
      .emit('user:banned', { userId, bannedUntil: bannedUntil.toISOString() });
  }
}
