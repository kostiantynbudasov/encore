import type { LoginRequest, ModeratorLoginRequest } from '@encore/contracts';
import { IsString, MaxLength } from 'class-validator';

// Nickname rules are checked by the sign-in use cases; these cap the raw input.

export class LoginDto implements LoginRequest {
  @IsString()
  @MaxLength(64)
  nickname: string;
}

export class ModeratorLoginDto implements ModeratorLoginRequest {
  @IsString()
  @MaxLength(64)
  nickname: string;

  @IsString()
  @MaxLength(200)
  accessCode: string;
}
