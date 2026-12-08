import type { ChatItemDto, ServerToClientEvents, SocketErrorPayload } from '@encore/contracts';
import { normalizeMessageText } from '@encore/domain';
import type { UserMessage } from '@encore/i18n';
import { computed, ref } from 'vue';
import { toUserMessage } from '../errors';
import type { RealtimeSocket } from '../socket';
import type { Feed } from './feed';
import type { PendingActions } from './pending-actions';

/** How long to wait for the `stream:join` acknowledgement before showing "Try again". */
export const JOIN_TIMEOUT_MS = 5_000;

export interface ChatDeps {
  socket: RealtimeSocket;
  streamId: string;
  feed: Feed;
  pending: PendingActions;
  me: () => { id: string; nickname: string } | null;
  loadHistory: (streamId: string) => Promise<ChatItemDto[]>;
  onError: (error: SocketErrorPayload) => void;
  newId?: () => string;
}

/**
 * Chat for one stream: joining, history, live messages, deletions, the viewer count
 * and optimistic sending (FR-CHAT-01..06, FR-STREAM-03, FR-MOD-02).
 */
export function createChat(deps: ChatDeps) {
  const viewers = ref(0);
  const status = ref<'loading' | 'ready' | 'error'>('loading');
  const newId = deps.newId ?? (() => crypto.randomUUID());

  const onMessage: ServerToClientEvents['chat:message'] = (message) => {
    if (message.streamId !== deps.streamId) return;
    if (message.clientId) deps.pending.settle(message.clientId);
    deps.feed.confirm({ ...message, kind: 'message' });
  };

  const onDeleted: ServerToClientEvents['chat:deleted'] = ({ streamId, messageId }) => {
    if (streamId === deps.streamId) deps.feed.removeMessage(messageId);
  };

  const onViewers: ServerToClientEvents['viewers:count'] = ({ streamId, count }) => {
    if (streamId === deps.streamId) viewers.value = count;
  };

  let syncRun = 0;

  /**
   * Join first, then load history: the ack guarantees no message falls in between (ADR-002).
   * The join has a timeout, so a server that never answers shows "Try again" instead of
   * loading forever. Only the latest run may write: a slow, older one is ignored.
   */
  async function sync(): Promise<void> {
    const run = ++syncRun;
    status.value = 'loading';
    deps.feed.beginSync();
    try {
      const ack = await deps.socket
        .timeout(JOIN_TIMEOUT_MS)
        .emitWithAck('stream:join', { streamId: deps.streamId });
      if (run !== syncRun) return;
      if (!ack.ok) {
        status.value = 'error';
        deps.onError(ack.error);
        return;
      }
      viewers.value = ack.viewers;
      // Back in the room: actions that survived the disconnect can be sent again (ADR-003).
      deps.pending.replay();
      const history = await deps.loadHistory(deps.streamId);
      if (run !== syncRun) return;
      deps.feed.replaceHistory(history);
      status.value = 'ready';
    } catch {
      if (run === syncRun) status.value = 'error';
    }
  }

  function start(): void {
    deps.socket.on('chat:message', onMessage);
    deps.socket.on('chat:deleted', onDeleted);
    deps.socket.on('viewers:count', onViewers);
    // Runs on the first connect and after every reconnect (FR-CHAT-06).
    deps.socket.on('connect', sync);
    if (deps.socket.connected) void sync();
  }

  function stop(): void {
    deps.socket.off('chat:message', onMessage);
    deps.socket.off('chat:deleted', onDeleted);
    deps.socket.off('viewers:count', onViewers);
    deps.socket.off('connect', sync);
    if (deps.socket.connected) deps.socket.emit('stream:leave', { streamId: deps.streamId });
  }

  /** FR-CHAT-02: shown at once as pending. Returns why it was not sent, or null. */
  function send(raw: string): UserMessage | null {
    let text: string;
    try {
      text = normalizeMessageText(raw);
    } catch (e) {
      return toUserMessage(e);
    }
    const me = deps.me();
    if (!me) return { key: 'common.chat.signIn' };
    const clientId = newId();
    deps.feed.addPending({
      kind: 'message',
      id: `pending:${clientId}`,
      clientId,
      streamId: deps.streamId,
      userId: me.id,
      nickname: me.nickname,
      text,
      createdAt: new Date().toISOString(),
    });
    deps.pending.track(clientId, { rollback: () => deps.feed.removePending(clientId) });
    deps.socket.emit('chat:send', { streamId: deps.streamId, text, clientId });
    return null;
  }

  return {
    viewers,
    status,
    isEmpty: computed(() => status.value === 'ready' && deps.feed.items.value.length === 0),
    start,
    stop,
    send,
    retry: sync,
  };
}
