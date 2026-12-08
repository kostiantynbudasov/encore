import { Inject, Injectable } from '@nestjs/common';
import type { ChatItemDto, MessageDto } from '@encore/contracts';
import {
  CHAT_HISTORY_SIZE,
  type Clock,
  type MessageRepository,
  postMessage,
  type RateLimiter,
  type StreamRepository,
  type UserRepository,
} from '@encore/domain';
import { toChatItemDto, toMessageDto } from '../common/presenters.js';
import { PrismaService } from '../infrastructure/prisma.service.js';
import { toGiftTransaction, toMessage } from '../infrastructure/row-mappers.js';
import {
  CHAT_RATE_LIMITER,
  CLOCK,
  MESSAGE_REPOSITORY,
  STREAM_REPOSITORY,
  USER_REPOSITORY,
} from '../infrastructure/tokens.js';
import { StreamsService } from '../streams/streams.service.js';

const withNickname = { select: { nickname: true } } as const;

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly streams: StreamsService,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(STREAM_REPOSITORY) private readonly streamRepository: StreamRepository,
    @Inject(MESSAGE_REPOSITORY) private readonly messages: MessageRepository,
    @Inject(CHAT_RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** FR-CHAT-02..04 through the domain use case. */
  async post(userId: string, streamId: string, text: string): Promise<MessageDto> {
    const message = await postMessage(
      {
        users: this.users,
        streams: this.streamRepository,
        messages: this.messages,
        rateLimiter: this.rateLimiter,
        clock: this.clock,
      },
      { userId, streamId, text },
    );
    return toMessageDto(message);
  }

  /** FR-CHAT-01: the last 50 feed items (non-deleted messages and gifts), oldest first. */
  async history(streamId: string): Promise<ChatItemDto[]> {
    await this.streams.get(streamId);
    const newestFirst = [{ createdAt: 'desc' }, { id: 'desc' }] as const;
    const [messages, gifts] = await Promise.all([
      this.prisma.message.findMany({
        where: { streamId, deletedAt: null },
        orderBy: [...newestFirst],
        take: CHAT_HISTORY_SIZE,
        include: { user: withNickname },
      }),
      this.prisma.giftTransaction.findMany({
        where: { streamId },
        orderBy: [...newestFirst],
        take: CHAT_HISTORY_SIZE,
        include: { fromUser: withNickname },
      }),
    ]);
    return [
      ...messages.map((row) => ({ kind: 'message' as const, value: toMessage(row) })),
      ...gifts.map((row) => ({ kind: 'gift' as const, value: toGiftTransaction(row) })),
    ]
      .sort(
        (a, b) =>
          b.value.createdAt.getTime() - a.value.createdAt.getTime() ||
          b.value.id.localeCompare(a.value.id),
      )
      .slice(0, CHAT_HISTORY_SIZE)
      .reverse()
      .map(toChatItemDto);
  }
}
