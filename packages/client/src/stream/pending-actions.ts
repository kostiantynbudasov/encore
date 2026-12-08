import type { ServerToClientEvents, SocketErrorPayload } from '@encore/contracts';
import type { RealtimeSocket } from '../socket';

export interface PendingAction {
  /** Undoes the optimistic change. */
  rollback: () => void;
  /**
   * Sends the action again with the same `clientId`. Only for actions the server applies
   * at most once per `clientId` (gifts): those survive a dropped connection and are replayed
   * after the rejoin, instead of being rolled back while they may already have gone through.
   */
  replay?: () => void;
}

/**
 * Optimistic actions waiting for the server, by `clientId` (ADR-003).
 *
 * There is one `error` listener per stream page: a rejection runs the rollback of exactly
 * the action it names, then reaches `onError`; an error without a `clientId` goes straight
 * to `onError`. When the connection drops, answers may be lost: actions that cannot be
 * replayed safely are rolled back, replayable ones wait for `replay()` after the rejoin.
 */
export function createPendingActions(deps: {
  socket: RealtimeSocket;
  onError: (error: SocketErrorPayload) => void;
}) {
  const actions = new Map<string, PendingAction>();

  function track(clientId: string, action: PendingAction): void {
    actions.set(clientId, action);
  }

  /** The server confirmed the action. Returns false if it was not pending here. */
  function settle(clientId: string): boolean {
    return actions.delete(clientId);
  }

  const onError: ServerToClientEvents['error'] = (error) => {
    if (error.clientId) {
      const action = actions.get(error.clientId);
      if (!action) return; // Already rolled back on disconnect.
      actions.delete(error.clientId);
      action.rollback();
    }
    deps.onError(error);
  };

  function onDisconnect(): void {
    for (const [clientId, action] of [...actions]) {
      if (action.replay) continue;
      actions.delete(clientId);
      action.rollback();
    }
  }

  /** Re-sends every replayable action still waiting. Call once the stream is rejoined. */
  function replay(): void {
    for (const action of [...actions.values()]) action.replay?.();
  }

  function start(): void {
    deps.socket.on('error', onError);
    deps.socket.on('disconnect', onDisconnect);
  }

  function stop(): void {
    deps.socket.off('error', onError);
    deps.socket.off('disconnect', onDisconnect);
    actions.clear();
  }

  return { track, settle, replay, start, stop };
}

export type PendingActions = ReturnType<typeof createPendingActions>;
