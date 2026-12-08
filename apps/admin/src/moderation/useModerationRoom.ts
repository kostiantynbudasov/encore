import { type ChatItem, useStreamRoom, useToastsStore } from '@encore/client';
import type { ServerToClientEvents } from '@encore/contracts';
import { useLocaleText } from '@encore/i18n';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';

export interface BanTarget {
  userId: string;
  nickname: string;
}

/** The moderator's view of a stream: the live chat with delete and ban (FR-MOD-01..03). */
export function useModerationRoom(streamId: string) {
  const session = useSessionStore();
  const toasts = useToastsStore();
  const router = useRouter();
  const { t, date } = useLocaleText();

  const room = useStreamRoom({
    streamId,
    session,
    onUnauthorized: () => {
      session.logout();
      void router.replace({ name: 'login' });
    },
  });

  const banTarget = ref<BanTarget | null>(null);

  /** FR-MOD-02. */
  function deleteMessage(messageId: string): void {
    room.socket.emit('mod:delete', { messageId });
  }

  /** FR-MOD-03. */
  function ban(minutes: number): void {
    if (banTarget.value) room.socket.emit('mod:ban', { userId: banTarget.value.userId, minutes });
  }

  const onBanned: ServerToClientEvents['user:banned'] = ({ userId, bannedUntil }) => {
    const target = banTarget.value;
    const name = target?.userId === userId ? target.nickname : t('admin.moderate.someone');
    toasts.show(t('admin.moderate.banned', { name, time: date(bannedUntil, 'time') }));
    if (target?.userId === userId) banTarget.value = null;
  };

  onMounted(() => room.socket.on('user:banned', onBanned));
  onBeforeUnmount(() => room.socket.off('user:banned', onBanned));

  /** Confirmed messages by other users can be moderated. */
  const canModerate = (item: ChatItem): item is Extract<ChatItem, { kind: 'message' }> =>
    item.kind === 'message' && !item.pending && item.userId !== session.user?.id;

  return {
    stream: room.stream,
    streamError: room.streamError,
    connection: room.connection,
    items: computed<readonly ChatItem[]>(() => room.feed.items.value),
    chatStatus: room.chat.status,
    isEmpty: room.chat.isEmpty,
    viewers: room.chat.viewers,
    banTarget,
    canModerate,
    deleteMessage,
    ban,
  };
}
