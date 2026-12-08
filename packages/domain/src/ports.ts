import type { GiftTransaction, Message, Stream, User } from './entities.js';
import type { GiftId } from './gifts.js';

/** Ports: the domain declares them, the API implements them. */

export interface Clock {
  now(): Date;
}

export interface RateLimiter {
  /** Records a hit and returns false when the key is over its limit. */
  tryConsume(key: string): boolean;
}

export interface AccessCodeVerifier {
  /** Compares against the configured moderator access code in constant time. */
  verify(code: string): boolean;
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  /** Nicknames are unique case-insensitively. */
  findByNickname(nickname: string): Promise<User | null>;
  /** Returns the user with this nickname, creating a viewer if none exists. Safe under concurrent calls. */
  findOrCreateViewer(input: { nickname: string; balance: number }): Promise<User>;
  setBannedUntil(id: string, until: Date): Promise<void>;
}

export interface StreamRepository {
  findById(id: string): Promise<Stream | null>;
}

export interface MessageRepository {
  create(input: { streamId: string; userId: string; text: string }): Promise<Message>;
  /** Soft-deletes; returns the message's stream, or null if it does not exist or is already deleted. */
  softDelete(id: string, at: Date): Promise<{ streamId: string } | null>;
}

export interface RecordedGift {
  transaction: GiftTransaction;
  /** The sender's balance now. */
  balance: number;
  /** True when this `clientId` was recorded before: nothing was debited this time. */
  replayed: boolean;
}

export type RecordGiftResult =
  ({ ok: true } & RecordedGift) | { ok: false; reason: 'INSUFFICIENT_FUNDS' };

export interface GiftLedger {
  /**
   * Debits the sender and stores the transaction as one step.
   * Must never let the balance go below zero under concurrent calls (NFR-DATA-01).
   * Records each `(fromUserId, clientId)` at most once, also under concurrent calls:
   * a repeat returns the stored gift with `replayed: true` (ADR-003).
   */
  recordGift(input: {
    fromUserId: string;
    streamId: string;
    giftId: GiftId;
    amount: number;
    clientId: string;
  }): Promise<RecordGiftResult>;
  /** The gift this sender already recorded with this `clientId`, if any. */
  findByClientId(fromUserId: string, clientId: string): Promise<RecordedGift | null>;
}
