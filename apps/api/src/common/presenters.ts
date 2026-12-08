import type { ChatItemDto, GiftTransactionDto, MessageDto, UserDto } from '@encore/contracts';
import type { GiftTransaction, Message, User } from '@encore/domain';

/** Domain entities → wire DTOs. Dates become ISO strings. */

export function toUserDto(user: User): UserDto {
  return { ...user, bannedUntil: user.bannedUntil?.toISOString() ?? null };
}

export function toMessageDto(message: Message): MessageDto {
  return { ...message, createdAt: message.createdAt.toISOString() };
}

export function toGiftTransactionDto(transaction: GiftTransaction): GiftTransactionDto {
  return { ...transaction, createdAt: transaction.createdAt.toISOString() };
}

export function toChatItemDto(
  item: { kind: 'message'; value: Message } | { kind: 'gift'; value: GiftTransaction },
): ChatItemDto {
  return item.kind === 'message'
    ? { kind: 'message', ...toMessageDto(item.value) }
    : { kind: 'gift', ...toGiftTransactionDto(item.value) };
}
