import type { GiftTransaction, Message, Stream, User } from '../entities.js';
import type {
  AccessCodeVerifier,
  Clock,
  GiftLedger,
  MessageRepository,
  RateLimiter,
  RecordedGift,
  RecordGiftResult,
  StreamRepository,
  UserRepository,
} from '../ports.js';

/** In-memory adapters for use-case tests. They honour the same contracts as the Prisma ones. */

export class FakeClock implements Clock {
  constructor(private current = new Date('2026-12-01T12:00:00Z')) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

export class StubRateLimiter implements RateLimiter {
  constructor(public allow = true) {}
  tryConsume(): boolean {
    return this.allow;
  }
}

export class FakeAccessCode implements AccessCodeVerifier {
  constructor(private readonly code: string) {}
  verify(code: string): boolean {
    return code === this.code;
  }
}

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'u-alice',
    nickname: 'alice',
    role: 'viewer',
    balance: 1_000,
    bannedUntil: null,
    ...overrides,
  };
}

export function makeStream(overrides: Partial<Stream> = {}): Stream {
  return { id: 's1', title: 'Synthwave', streamerName: 'nova', isLive: true, ...overrides };
}

export class InMemoryUsers implements UserRepository {
  readonly byId = new Map<string, User>();
  constructor(users: User[] = []) {
    users.forEach((u) => this.byId.set(u.id, u));
  }
  async findById(id: string): Promise<User | null> {
    return this.byId.get(id) ?? null;
  }
  async findByNickname(nickname: string): Promise<User | null> {
    const key = nickname.toLowerCase();
    return [...this.byId.values()].find((u) => u.nickname.toLowerCase() === key) ?? null;
  }
  async findOrCreateViewer(input: { nickname: string; balance: number }): Promise<User> {
    const existing = await this.findByNickname(input.nickname);
    if (existing) return existing;
    const user = makeUser({ id: `u-${this.byId.size + 1}`, ...input });
    this.byId.set(user.id, user);
    return user;
  }
  async setBannedUntil(id: string, until: Date): Promise<void> {
    const user = this.byId.get(id);
    if (user) user.bannedUntil = until;
  }
}

export class InMemoryStreams implements StreamRepository {
  constructor(private readonly streams: Stream[] = [makeStream()]) {}
  async findById(id: string): Promise<Stream | null> {
    return this.streams.find((s) => s.id === id) ?? null;
  }
}

export class InMemoryMessages implements MessageRepository {
  readonly items: Message[] = [];
  readonly deleted = new Set<string>();
  constructor(
    private readonly users: InMemoryUsers,
    private readonly clock: Clock,
  ) {}
  async create(input: { streamId: string; userId: string; text: string }): Promise<Message> {
    const message: Message = {
      id: `m-${this.items.length + 1}`,
      nickname: this.users.byId.get(input.userId)?.nickname ?? '?',
      createdAt: this.clock.now(),
      ...input,
    };
    this.items.push(message);
    return message;
  }
  async softDelete(id: string): Promise<{ streamId: string } | null> {
    const message = this.items.find((m) => m.id === id);
    if (!message || this.deleted.has(id)) return null;
    this.deleted.add(id);
    return { streamId: message.streamId };
  }
}

export class InMemoryLedger implements GiftLedger {
  readonly transactions: GiftTransaction[] = [];
  private readonly byClientId = new Map<string, GiftTransaction>();
  constructor(
    private readonly users: InMemoryUsers,
    private readonly clock: Clock,
  ) {}
  async recordGift(input: Parameters<GiftLedger['recordGift']>[0]): Promise<RecordGiftResult> {
    const earlier = await this.findByClientId(input.fromUserId, input.clientId);
    if (earlier) return { ok: true, ...earlier };
    const user = this.users.byId.get(input.fromUserId);
    if (!user || user.balance < input.amount) return { ok: false, reason: 'INSUFFICIENT_FUNDS' };
    user.balance -= input.amount;
    const { clientId, ...fields } = input;
    const transaction: GiftTransaction = {
      id: `t-${this.transactions.length + 1}`,
      nickname: user.nickname,
      createdAt: this.clock.now(),
      ...fields,
    };
    this.transactions.push(transaction);
    this.byClientId.set(`${input.fromUserId}|${clientId}`, transaction);
    return { ok: true, transaction, balance: user.balance, replayed: false };
  }
  async findByClientId(fromUserId: string, clientId: string): Promise<RecordedGift | null> {
    const transaction = this.byClientId.get(`${fromUserId}|${clientId}`);
    const user = this.users.byId.get(fromUserId);
    return transaction && user ? { transaction, balance: user.balance, replayed: true } : null;
  }
}
