import { MESSAGE_MAX_LENGTH } from '@encore/domain';
import { IsString, IsUUID, MaxLength } from 'class-validator';

export class ChatSendDto {
  @IsUUID()
  streamId: string;

  // Length after trimming is a domain rule (FR-CHAT-03); this only caps the raw input.
  @IsString()
  @MaxLength(MESSAGE_MAX_LENGTH * 2)
  text: string;

  @IsString()
  @MaxLength(64)
  clientId: string;
}
