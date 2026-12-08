import { UseGuards } from '@nestjs/common';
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
import { StreamMemberGuard } from '../realtime/stream-member.guard.js';
import { GiftSendDto } from './gifts.dto.js';
import { GiftsService } from './gifts.service.js';

@RealtimeGateway()
export class GiftsGateway {
  @WebSocketServer() private server: RealtimeServer;

  constructor(private readonly gifts: GiftsService) {}

  /**
   * FR-GIFT-03..08. The order is part of the contract: `gift:sent` (room) confirms the
   * optimistic gift, `balance:updated` (sender's tabs) settles the balance, then the
   * room gets the new leaderboard.
   *
   * A replay (same `clientId`, the first answer was lost) changed nothing: only the
   * sending socket hears the stored gift again, and the room is not told twice.
   */
  @SubscribeMessage('gift:send')
  @UseGuards(StreamMemberGuard)
  async send(
    @ConnectedSocket() socket: RealtimeSocket,
    @MessageBody() { streamId, giftId, clientId }: GiftSendDto,
  ): Promise<void> {
    const userId = socket.data.user.id;
    const { transaction, balance, replayed } = await this.gifts.send(
      userId,
      streamId,
      giftId,
      clientId,
    );
    if (replayed) {
      socket.emit('gift:sent', { ...transaction, clientId });
      socket.emit('balance:updated', { balance });
      return;
    }
    const room = this.server.to(streamRoom(streamId));
    room.emit('gift:sent', { ...transaction, clientId });
    this.server.to(userRoom(userId)).emit('balance:updated', { balance });
    room.emit('leaderboard:updated', { streamId, entries: await this.gifts.leaderboard(streamId) });
  }
}
