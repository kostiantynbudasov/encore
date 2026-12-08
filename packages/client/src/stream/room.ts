import type { ChatItemDto, SocketErrorPayload, StreamDto } from '@encore/contracts';
import { type UserMessage, useLocaleText } from '@encore/i18n';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { messageFor, toUserMessage } from '../errors';
import { apiGet } from '../http';
import type { SessionStore } from '../session';
import { connectSocket, useConnectionStatus } from '../socket';
import { useToastsStore } from '../toasts';
import { createChat } from './chat';
import { createFeed } from './feed';
import { createPendingActions } from './pending-actions';

export interface StreamRoomOptions {
  streamId: string;
  session: SessionStore;
  /** The socket handshake was refused: the token is no longer valid. */
  onUnauthorized: () => void;
  /** Runs before the error is shown as a toast. */
  onError?: (error: SocketErrorPayload) => void;
}

/**
 * What every stream page shares, in Web and Admin: the socket, the feed, chat,
 * pending actions, the stream itself and one place that turns errors into toasts (FR-ERR-02).
 */
export function useStreamRoom(options: StreamRoomOptions) {
  const { streamId, session } = options;
  const toasts = useToastsStore();
  const { message } = useLocaleText();
  const socket = connectSocket(session.token ?? '', options.onUnauthorized);
  const connection = useConnectionStatus();
  const stream = ref<StreamDto | null>(null);
  const streamError = ref<UserMessage | null>(null);

  function onError(error: SocketErrorPayload): void {
    options.onError?.(error);
    toasts.error(message(messageFor(error.code, error)));
  }

  const feed = createFeed();
  const pending = createPendingActions({ socket, onError });
  const chat = createChat({
    socket,
    streamId,
    feed,
    pending,
    me: () => session.user,
    loadHistory: (id) => apiGet<ChatItemDto[]>(`/streams/${id}/chat`),
    onError,
  });

  onMounted(async () => {
    pending.start();
    chat.start();
    try {
      stream.value = await apiGet<StreamDto>(`/streams/${streamId}`);
    } catch (e) {
      streamError.value = toUserMessage(e);
    }
  });

  onBeforeUnmount(() => {
    chat.stop();
    pending.stop();
  });

  return { socket, connection, stream, streamError, feed, pending, chat };
}
