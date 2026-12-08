import {
  findGift,
  type GiftId,
  type GiftTransaction,
  type Message,
  type User,
} from '@encore/domain';
import type {
  GiftTransaction as GiftTransactionRow,
  Message as MessageRow,
  User as UserRow,
} from '../generated/prisma/client.js';

/** Database rows → domain entities. */

type WithNickname = { nickname: string };

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    nickname: row.nickname,
    role: row.role,
    balance: row.balance,
    bannedUntil: row.bannedUntil,
  };
}

export function toMessage(row: MessageRow & { user: WithNickname }): Message {
  return {
    id: row.id,
    streamId: row.streamId,
    userId: row.userId,
    nickname: row.user.nickname,
    text: row.text,
    createdAt: row.createdAt,
  };
}

export function toGiftTransaction(
  row: GiftTransactionRow & { fromUser: WithNickname },
): GiftTransaction {
  return {
    id: row.id,
    streamId: row.streamId,
    fromUserId: row.fromUserId,
    nickname: row.fromUser.nickname,
    giftId: toGiftId(row.giftId),
    amount: row.amount,
    createdAt: row.createdAt,
  };
}

function toGiftId(value: string): GiftId {
  const gift = findGift(value);
  if (!gift) throw new Error(`Unknown gift id in storage: ${value}`);
  return gift.id;
}
