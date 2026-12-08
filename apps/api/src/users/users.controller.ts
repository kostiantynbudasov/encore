import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import type { UserDto } from '@encore/contracts';
import { DomainError, type UserRepository } from '@encore/domain';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { toUserDto } from '../common/presenters.js';
import { USER_REPOSITORY } from '../infrastructure/tokens.js';

@Controller('me')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  /** Profile, balance and ban state of the signed-in user (FR-AUTH-02). */
  @Get()
  async me(@CurrentUser() current: AuthUser): Promise<UserDto> {
    const user = await this.users.findById(current.id);
    if (!user) throw new DomainError('UNAUTHORIZED', 'Your account no longer exists.');
    return toUserDto(user);
  }
}
