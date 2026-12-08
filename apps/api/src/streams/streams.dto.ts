import { IsUUID } from 'class-validator';

export class StreamRefDto {
  @IsUUID()
  streamId: string;
}
