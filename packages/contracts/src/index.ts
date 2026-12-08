/**
 * Wire contracts shared by Web, Admin and API (NFR-ARCH-02, SPEC.md §7).
 * Types only. Dates travel as ISO 8601 strings.
 */
import type { ErrorCode, GiftId, Role } from '@encore/domain';

export type { ErrorCode, GiftId, Role };

// ---------- Resources ----------

export interface UserDto {
  id: string;
  nickname: string;
  role: Role;
  balance: number;
  bannedUntil: string | null;
}

export interface StreamDto {
  id: string;
  title: string;
  streamerName: string;
  isLive: boolean;
}

export interface MessageDto {
  id: string;
  streamId: string;
  userId: string;
  nickname: string;
  text: string;
  createdAt: string;
}

export interface GiftTransactionDto {
  id: string;
  streamId: string;
  fromUserId: string;
  nickname: string;
  giftId: GiftId;
  amount: number;
  createdAt: string;
}

/** One line of the chat feed: messages and gifts share a single timeline. */
export type ChatItemDto =
  (MessageDto & { kind: 'message' }) | (GiftTransactionDto & { kind: 'gift' });

export interface LeaderboardEntryDto {
  userId: string;
  nickname: string;
  total: number;
}

// ---------- REST (prefix /api) ----------

export interface LoginRequest {
  nickname: string;
}

export interface ModeratorLoginRequest {
  nickname: string;
  accessCode: string;
}

export interface LoginResponse {
  token: string;
  user: UserDto;
}

export interface TransactionsQuery {
  streamId?: string;
  nickname?: string;
  cursor?: string;
  limit?: number;
}

/** FR-MOD-04. `total` (rows matching the filters) comes with the first page only. */
export interface TransactionsPage {
  items: GiftTransactionDto[];
  nextCursor: string | null;
  total?: number;
}

/** Uniform REST error body (FR-ERR-01). */
export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
  details?: Record<string, unknown>;
  requestId: string;
}

// ---------- WebSocket (Socket.IO) ----------

export interface SocketErrorPayload {
  code: ErrorCode;
  message: string;
  /** For VALIDATION_ERROR: `{ rule, …limits }`, so clients can translate it (ADR-005). */
  details?: Record<string, unknown>;
  clientId?: string;
}

/** Reply to `stream:join`. After `ok`, the client is in the room and can load history. */
export type JoinAck = { ok: true; viewers: number } | { ok: false; error: SocketErrorPayload };

export interface ClientToServerEvents {
  'stream:join': (payload: { streamId: string }, ack: (result: JoinAck) => void) => void;
  'stream:leave': (payload: { streamId: string }) => void;
  'chat:send': (payload: { streamId: string; text: string; clientId: string }) => void;
  'gift:send': (payload: { streamId: string; giftId: GiftId; clientId: string }) => void;
  'mod:delete': (payload: { messageId: string }) => void;
  'mod:ban': (payload: { userId: string; minutes: number }) => void;
}

export interface ServerToClientEvents {
  'viewers:count': (payload: { streamId: string; count: number }) => void;
  'chat:message': (payload: MessageDto & { clientId?: string }) => void;
  'gift:sent': (payload: GiftTransactionDto & { clientId?: string }) => void;
  'balance:updated': (payload: { balance: number }) => void;
  'leaderboard:updated': (payload: { streamId: string; entries: LeaderboardEntryDto[] }) => void;
  'chat:deleted': (payload: { streamId: string; messageId: string }) => void;
  'user:banned': (payload: { userId: string; bannedUntil: string }) => void;
  error: (payload: SocketErrorPayload) => void;
}
