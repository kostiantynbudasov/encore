import type { Message } from '../entities.js';
import { DomainError } from '../errors.js';
import { assertCanParticipate } from '../policies.js';
import type {
  Clock,
  MessageRepository,
  RateLimiter,
  StreamRepository,
  UserRepository,
} from '../ports.js';
import { normalizeMessageText } from '../validation.js';

export interface PostMessageDeps {
  users: UserRepository;
  streams: StreamRepository;
  messages: MessageRepository;
  rateLimiter: RateLimiter;
  clock: Clock;
}

/** FR-CHAT-02..04, FR-MOD-03, FR-STREAM-04. */
export async function postMessage(
  deps: PostMessageDeps,
  input: { userId: string; streamId: string; text: string },
): Promise<Message> {
  const text = normalizeMessageText(input.text);
  const [user, stream] = await Promise.all([
    deps.users.findById(input.userId),
    deps.streams.findById(input.streamId),
  ]);
  if (!user) throw new DomainError('UNAUTHORIZED', 'Unknown user.');
  if (!stream) throw new DomainError('NOT_FOUND', 'Stream not found.');
  assertCanParticipate(user, stream, deps.clock.now());
  if (!deps.rateLimiter.tryConsume(user.id)) {
    throw new DomainError('RATE_LIMITED', 'You are sending messages too fast.');
  }
  return deps.messages.create({ streamId: stream.id, userId: user.id, text });
}
