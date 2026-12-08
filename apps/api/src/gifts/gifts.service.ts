import { Inject, Injectable } from '@nestjs/common';
import type { GiftTransactionDto, LeaderboardEntryDto } from '@encore/contracts';
import {
  type Clock,
  type GiftLedger,
  LEADERBOARD_SIZE,
  type RateLimiter,
  sendGift,
  type StreamRepository,
  type UserRepository,
} from '@encore/domain';
import { toGiftTransactionDto } from '../common/presenters.js';
import { PrismaService } from '../infrastructure/prisma.service.js';
import {
  CLOCK,
  GIFT_LEDGER,
  GIFT_RATE_LIMITER,
  STREAM_REPOSITORY,
  USER_REPOSITORY,
} from '../infrastructure/tokens.js';
import { StreamsService } from '../streams/streams.service.js';

@Injectable()
export class GiftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly streams: StreamsService,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(STREAM_REPOSITORY) private readonly streamRepository: StreamRepository,
    @Inject(GIFT_LEDGER) private readonly ledger: GiftLedger,
    @Inject(GIFT_RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** FR-GIFT-03..06, 08 through the domain use case. */
  async send(
    userId: string,
    streamId: string,
    giftId: string,
    clientId: string,
  ): Promise<{ transaction: GiftTransactionDto; balance: number; replayed: boolean }> {
    const { transaction, balance, replayed } = await sendGift(
      {
        users: this.users,
        streams: this.streamRepository,
        ledger: this.ledger,
        rateLimiter: this.rateLimiter,
        clock: this.clock,
      },
      { userId, streamId, giftId, clientId },
    );
    return { transaction: toGiftTransactionDto(transaction), balance, replayed };
  }

  /** FR-GIFT-07: top 5 senders by total coins; ties by nickname ascending. */
  async leaderboard(streamId: string): Promise<LeaderboardEntryDto[]> {
    await this.streams.get(streamId);
    return this.prisma.$queryRaw<LeaderboardEntryDto[]>`
      SELECT u.id AS "userId", u.nickname, SUM(t.amount)::int AS total
      FROM gift_transactions t
      JOIN users u ON u.id = t.from_user_id
      WHERE t.stream_id = ${streamId}::uuid
      GROUP BY u.id, u.nickname
      ORDER BY total DESC, u.nickname ASC
      LIMIT ${LEADERBOARD_SIZE}`;
  }
}
