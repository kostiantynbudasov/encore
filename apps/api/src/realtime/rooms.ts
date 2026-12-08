import type { ClientToServerEvents, ServerToClientEvents } from '@encore/contracts';
import type { Server, Socket } from 'socket.io';
import type { AuthUser } from '../auth/auth.types.js';

export interface SocketData {
  user: AuthUser;
}

export type RealtimeServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;
export type RealtimeSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

/** Everyone watching a stream. */
export const streamRoom = (streamId: string): string => `stream:${streamId}`;
/** Every tab of one user: balance updates and bans reach all of them. */
export const userRoom = (userId: string): string => `user:${userId}`;
