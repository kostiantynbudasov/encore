import { DomainError } from '../errors.js';
import { assertModerator } from '../policies.js';
import type { Clock, MessageRepository, UserRepository } from '../ports.js';

export interface DeleteMessageDeps {
  users: UserRepository;
  messages: MessageRepository;
  clock: Clock;
}

/** FR-MOD-02, NFR-SEC-02: only moderators delete, and deletion is soft. */
export async function deleteMessage(
  deps: DeleteMessageDeps,
  input: { moderatorId: string; messageId: string },
): Promise<{ streamId: string; messageId: string }> {
  assertModerator(await deps.users.findById(input.moderatorId), 'delete messages');
  const deleted = await deps.messages.softDelete(input.messageId, deps.clock.now());
  if (!deleted) throw new DomainError('NOT_FOUND', 'Message not found.');
  return { streamId: deleted.streamId, messageId: input.messageId };
}
