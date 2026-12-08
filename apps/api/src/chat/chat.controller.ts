import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import type { ChatItemDto } from '@encore/contracts';
import { AuthGuard } from '../auth/auth.guard.js';
import { ChatService } from './chat.service.js';

@Controller('streams/:id/chat')
@UseGuards(AuthGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  /** FR-CHAT-01. */
  @Get()
  history(@Param('id', ParseUUIDPipe) streamId: string): Promise<ChatItemDto[]> {
    return this.chat.history(streamId);
  }
}
