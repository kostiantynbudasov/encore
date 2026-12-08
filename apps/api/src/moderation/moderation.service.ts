import { Inject, Injectable } from '@nestjs/common';
import {
  banUser,
  type Clock,
  deleteMessage,
  type MessageRepository,
  type UserRepository,
} from '@encore/domain';
import { CLOCK, MESSAGE_REPOSITORY, USER_REPOSITORY } from '../infrastructure/tokens.js';

/** Moderation commands through the domain use cases (FR-MOD-02, FR-MOD-03). */
@Injectable()
export class ModerationService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(MESSAGE_REPOSITORY) private readonly messages: MessageRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  deleteMessage(moderatorId: string, messageId: string): Promise<{ streamId: string }> {
    return deleteMessage(
      { users: this.users, messages: this.messages, clock: this.clock },
      { moderatorId, messageId },
    );
  }

  ban(moderatorId: string, userId: string, minutes: number): Promise<{ bannedUntil: Date }> {
    return banUser({ users: this.users, clock: this.clock }, { moderatorId, userId, minutes });
  }
}
