import { Inject, Injectable } from '@nestjs/common';
import type { LoginResponse } from '@encore/contracts';
import {
  type AccessCodeVerifier,
  signInModerator,
  signInViewer,
  type User,
  type UserRepository,
} from '@encore/domain';
import { toUserDto } from '../common/presenters.js';
import { ACCESS_CODE_VERIFIER, USER_REPOSITORY } from '../infrastructure/tokens.js';
import { TokenService } from './token.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly tokens: TokenService,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ACCESS_CODE_VERIFIER) private readonly accessCode: AccessCodeVerifier,
  ) {}

  /** FR-AUTH-01. */
  async loginViewer(nickname: string): Promise<LoginResponse> {
    return this.session(await signInViewer({ users: this.users }, { nickname }));
  }

  /** FR-AUTH-03. */
  async loginModerator(nickname: string, accessCode: string): Promise<LoginResponse> {
    const user = await signInModerator(
      { users: this.users, accessCode: this.accessCode },
      { nickname, accessCode },
    );
    return this.session(user);
  }

  private async session(user: User): Promise<LoginResponse> {
    return { token: await this.tokens.sign(user), user: toUserDto(user) };
  }
}
