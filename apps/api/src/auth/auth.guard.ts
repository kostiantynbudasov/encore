import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { assertModerator, type UserRepository } from '@encore/domain';
import type { Request } from 'express';
import { USER_REPOSITORY } from '../infrastructure/tokens.js';
import type { AuthUser } from './auth.types.js';
import { TokenService } from './token.service.js';

export type AuthedRequest = Request & { user: AuthUser };

function bearer(request: Request): string | undefined {
  const [scheme, token] = (request.header('authorization') ?? '').split(' ');
  return scheme === 'Bearer' ? token : undefined;
}

/** REST: requires a valid session token (FR-AUTH-02). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly tokens: TokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    request.user = await this.tokens.verify(bearer(request));
    return true;
  }
}

/**
 * REST: moderators only (FR-AUTH-03, NFR-SEC-02). Use after AuthGuard.
 * The role is read from storage, like the moderation use cases do, not trusted from the token.
 */
@Injectable()
export class ModeratorGuard implements CanActivate {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user } = context.switchToHttp().getRequest<AuthedRequest>();
    assertModerator(await this.users.findById(user.id), 'open this page');
    return true;
  }
}
