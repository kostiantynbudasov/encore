import type { TransactionsQuery } from '@encore/contracts';
import { BAN_MINUTES_MAX, BAN_MINUTES_MIN } from '@encore/domain';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';

export const TRANSACTIONS_PAGE_DEFAULT = 100;
export const TRANSACTIONS_PAGE_MAX = 500;

export class TransactionsQueryDto implements TransactionsQuery {
  @IsOptional()
  @IsUUID()
  streamId?: string;

  /** Prefix match on the sender nickname, case-insensitive. */
  @IsOptional()
  @Matches(/^[A-Za-z0-9_]{1,20}$/, {
    message: 'nickname filter: latin letters, digits or underscore',
  })
  nickname?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(TRANSACTIONS_PAGE_MAX)
  limit?: number;
}

export class DeleteMessageDto {
  @IsUUID()
  messageId: string;
}

export class BanUserDto {
  @IsUUID()
  userId: string;

  @IsInt()
  @Min(BAN_MINUTES_MIN)
  @Max(BAN_MINUTES_MAX)
  minutes: number;
}
