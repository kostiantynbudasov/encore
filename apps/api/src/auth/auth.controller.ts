import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import type { LoginResponse } from '@encore/contracts';
import { LoginDto, ModeratorLoginDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  login(@Body() body: LoginDto): Promise<LoginResponse> {
    return this.auth.loginViewer(body.nickname);
  }

  @Post('moderator-login')
  @HttpCode(200)
  moderatorLogin(@Body() body: ModeratorLoginDto): Promise<LoginResponse> {
    return this.auth.loginModerator(body.nickname, body.accessCode);
  }
}
