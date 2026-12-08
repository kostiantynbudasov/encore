import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketServer,
} from '@nestjs/websockets';
import { UseGuards } from '@nestjs/common';
import { RealtimeGateway } from '../realtime/realtime-gateway.decorator.js';
import { type RealtimeServer, type RealtimeSocket, streamRoom } from '../realtime/rooms.js';
import { StreamMemberGuard } from '../realtime/stream-member.guard.js';
import { ChatSendDto } from './chat.dto.js';
import { ChatService } from './chat.service.js';

@RealtimeGateway()
export class ChatGateway {
  @WebSocketServer() private server: RealtimeServer;

  constructor(private readonly chat: ChatService) {}

  /** FR-CHAT-02..04. The room gets the message with the sender's clientId, which confirms it. */
  @SubscribeMessage('chat:send')
  @UseGuards(StreamMemberGuard)
  async send(
    @ConnectedSocket() socket: RealtimeSocket,
    @MessageBody() { streamId, text, clientId }: ChatSendDto,
  ): Promise<void> {
    const message = await this.chat.post(socket.data.user.id, streamId, text);
    this.server.to(streamRoom(streamId)).emit('chat:message', { ...message, clientId });
  }
}
