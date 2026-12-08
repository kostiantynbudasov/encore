import { Injectable } from '@nestjs/common';

/**
 * Who is watching which stream (FR-STREAM-03).
 * Counts unique users: several tabs of one user count once.
 * In memory, so it assumes one API instance (ADR-002).
 */
@Injectable()
export class PresenceRegistry {
  private readonly streams = new Map<string, Map<string, Set<string>>>();

  join(streamId: string, userId: string, socketId: string): number {
    const users = this.streams.get(streamId) ?? new Map<string, Set<string>>();
    const sockets = users.get(userId) ?? new Set<string>();
    sockets.add(socketId);
    users.set(userId, sockets);
    this.streams.set(streamId, users);
    return users.size;
  }

  leave(streamId: string, userId: string, socketId: string): number {
    const users = this.streams.get(streamId);
    if (!users) return 0;
    const sockets = users.get(userId);
    sockets?.delete(socketId);
    if (sockets && sockets.size === 0) users.delete(userId);
    if (users.size === 0) this.streams.delete(streamId);
    return users.size;
  }

  /** Removes a socket everywhere; returns the new count of each stream it was in. */
  leaveAll(userId: string, socketId: string): Array<{ streamId: string; count: number }> {
    const changed: Array<{ streamId: string; count: number }> = [];
    for (const [streamId, users] of this.streams) {
      if (users.get(userId)?.has(socketId)) {
        changed.push({ streamId, count: this.leave(streamId, userId, socketId) });
      }
    }
    return changed;
  }

  count(streamId: string): number {
    return this.streams.get(streamId)?.size ?? 0;
  }
}
