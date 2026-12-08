import { Injectable } from '@nestjs/common';
import type { TransactionsPage } from '@encore/contracts';
import { toGiftTransactionDto } from '../common/presenters.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../infrastructure/prisma.service.js';
import { toGiftTransaction } from '../infrastructure/row-mappers.js';
import { decodeCursor, encodeCursor } from './cursor.js';
import { TRANSACTIONS_PAGE_DEFAULT, type TransactionsQueryDto } from './moderation.dto.js';

/** Read side of the transaction feed (FR-MOD-04): newest first, keyset pagination. */
@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  async page(query: TransactionsQueryDto): Promise<TransactionsPage> {
    const limit = query.limit ?? TRANSACTIONS_PAGE_DEFAULT;
    const filters: Prisma.GiftTransactionWhereInput = {
      ...(query.streamId ? { streamId: query.streamId } : {}),
      ...(query.nickname
        ? { fromUser: { nicknameKey: { startsWith: query.nickname.toLowerCase() } } }
        : {}),
    };
    const after = query.cursor ? decodeCursor(query.cursor) : null;
    const where: Prisma.GiftTransactionWhereInput = after
      ? {
          AND: [
            filters,
            {
              OR: [
                { createdAt: { lt: after.createdAt } },
                { createdAt: after.createdAt, id: { lt: after.id } },
              ],
            },
          ],
        }
      : filters;

    const [rows, total] = await Promise.all([
      this.prisma.giftTransaction.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        include: { fromUser: { select: { nickname: true } } },
      }),
      after ? undefined : this.prisma.giftTransaction.count({ where: filters }),
    ]);

    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      items: page.map((row) => toGiftTransactionDto(toGiftTransaction(row))),
      nextCursor: rows.length > limit && last ? encodeCursor(last) : null,
      ...(total !== undefined ? { total } : {}),
    };
  }
}
