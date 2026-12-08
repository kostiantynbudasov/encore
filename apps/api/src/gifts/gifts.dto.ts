import { GIFT_IDS, type GiftId } from '@encore/domain';
import { IsIn, IsString, IsUUID, MaxLength } from 'class-validator';

export class GiftSendDto {
  @IsUUID()
  streamId: string;

  @IsIn(GIFT_IDS, { message: 'giftId must be one of the catalog gifts' })
  giftId: GiftId;

  @IsString()
  @MaxLength(64)
  clientId: string;
}
