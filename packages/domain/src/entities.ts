import type { GiftId } from './gifts.js';

export type Role = 'viewer' | 'moderator';

export interface User {
  id: string;
  nickname: string;
  role: Role;
  balance: number;
  bannedUntil: Date | null;
}

export interface Stream {
  id: string;
  title: string;
  streamerName: string;
  isLive: boolean;
}

export interface Message {
  id: string;
  streamId: string;
  userId: string;
  /** The author's nickname, so a message can be shown without another lookup. */
  nickname: string;
  text: string;
  createdAt: Date;
}

export interface GiftTransaction {
  id: string;
  streamId: string;
  fromUserId: string;
  /** The sender's nickname, so a gift can be shown without another lookup. */
  nickname: string;
  giftId: GiftId;
  amount: number;
  createdAt: Date;
}
