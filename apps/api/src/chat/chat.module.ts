import { Module } from '@nestjs/common';
import { StreamsModule } from '../streams/streams.module.js';
import { ChatController } from './chat.controller.js';
import { ChatGateway } from './chat.gateway.js';
import { ChatService } from './chat.service.js';

/** FR-CHAT-01..06. */
@Module({
  imports: [StreamsModule],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway],
})
export class ChatModule {}
