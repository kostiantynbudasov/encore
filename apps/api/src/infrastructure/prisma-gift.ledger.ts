import { Injectable } from '@nestjs/common';
import type { GiftId, GiftLedger, RecordedGift, RecordGiftResult } from '@encore/domain';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from './prisma.service.js';
import { toGiftTransaction } from './row-mappers.js';

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/**
 * Atomic check-and-debit (FR-GIFT-05, NFR-DATA-01, ADR-003).
 *
 * The conditional UPDATE is the whole trick: PostgreSQL locks the row, and a
 * concurrent UPDATE waits, then re-checks `balance >= amount` against the new
 * value. So two requests can never spend the same coins, at any isolation
 * level. The CHECK (balance >= 0) constraint is a second line of defence.
 *
 * Idempotency (FR-GIFT-08): the unique index on (from_user_id, client_id) lets only one
 * of two identical requests commit. The other one's insert fails, its whole transaction
 * (the debit included) rolls back, and it answers with the gift that did commit.
 */
@Injectable()
export class PrismaGiftLedger implements GiftLedger {
  constructor(private readonly prisma: PrismaService) {}

  async recordGift(input: {
    fromUserId: string;
    streamId: string;
    giftId: GiftId;
    amount: number;
    clientId: string;
  }): Promise<RecordGiftResult> {
    try {
      return await this.debitAndRecord(input);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const earlier = await this.findByClientId(input.fromUserId, input.clientId);
      if (!earlier) throw error;
      return { ok: true, ...earlier };
    }
  }

  async findByClientId(fromUserId: string, clientId: string): Promise<RecordedGift | null> {
    const row = await this.prisma.giftTransaction.findUnique({
      where: { fromUserId_clientId: { fromUserId, clientId } },
      include: { fromUser: { select: { nickname: true, balance: true } } },
    });
    if (!row) return null;
    return { transaction: toGiftTransaction(row), balance: row.fromUser.balance, replayed: true };
  }

  private debitAndRecord(input: Parameters<GiftLedger['recordGift']>[0]) {
    return this.prisma.$transaction(async (tx): Promise<RecordGiftResult> => {
      const debited = await tx.$queryRaw<Array<{ balance: number; nickname: string }>>`
        UPDATE users
        SET balance = balance - ${input.amount}
        WHERE id = ${input.fromUserId}::uuid AND balance >= ${input.amount}
        RETURNING balance, nickname`;
      const sender = debited[0];
      if (!sender) return { ok: false, reason: 'INSUFFICIENT_FUNDS' };

      const row = await tx.giftTransaction.create({ data: input });
      return {
        ok: true,
        balance: sender.balance,
        transaction: toGiftTransaction({ ...row, fromUser: { nickname: sender.nickname } }),
        replayed: false,
      };
    });
  }
}
