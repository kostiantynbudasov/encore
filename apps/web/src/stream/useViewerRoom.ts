import { apiGet, type ChatItem, useStreamRoom, useToastsStore } from '@encore/client';
import type { GiftId, LeaderboardEntryDto, ServerToClientEvents } from '@encore/contracts';
import { useLocaleText } from '@encore/i18n';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';
import { createGifts } from './gifts';

/** Everything the viewer's stream page does (FR-STREAM-02): chat, gifts, bans, reconnects. */
export function useViewerRoom(streamId: string) {
  const session = useSessionStore();
  const toasts = useToastsStore();
  const router = useRouter();
  const { t, date, message } = useLocaleText();

  const room = useStreamRoom({
    streamId,
    session,
    onUnauthorized: () => {
      session.logout();
      void router.replace({ name: 'login' });
    },
    // A ban from another tab or an expired session view: re-read the profile.
    onError: (error) => {
      if (error.code === 'BANNED') void session.refresh();
    },
  });

  const gifts = createGifts({
    socket: room.socket,
    streamId,
    feed: room.feed,
    pending: room.pending,
    me: () => session.user,
    serverBalance: () => session.user?.balance ?? 0,
    showBalance: (balance) => session.patchUser({ balance }),
    loadBalance: async () => (await session.refresh()).balance,
    loadLeaderboard: (id) => apiGet<LeaderboardEntryDto[]>(`/streams/${id}/leaderboard`),
  });

  // Ticks so a ban unlocks by itself when it expires.
  const now = ref(Date.now());
  let ticker: ReturnType<typeof setInterval> | undefined;

  /** FR-MOD-03: a ban from Admin locks this viewer at once, without a reload. */
  const onBanned: ServerToClientEvents['user:banned'] = ({ userId, bannedUntil }) => {
    if (userId !== session.user?.id) return;
    session.patchUser({ bannedUntil });
    now.value = Date.now();
  };

  onMounted(() => {
    // ADR-006: `?perf` loads the chat storm and metrics; a lazy chunk nobody else downloads.
    if (new URLSearchParams(location.search).has('perf')) {
      void import('@/perf').then((perf) =>
        perf.installPerfTools({ socket: room.socket, streamId }),
      );
    }
    gifts.start();
    room.socket.on('user:banned', onBanned);
    ticker = setInterval(() => (now.value = Date.now()), 5_000);
  });

  onBeforeUnmount(() => {
    gifts.stop();
    room.socket.off('user:banned', onBanned);
    clearInterval(ticker);
  });

  /** Why chat and gifts are locked, or null (FR-STREAM-04, FR-MOD-03, FR-CHAT-06). */
  const blockedReason = computed<string | null>(() => {
    if (room.stream.value && !room.stream.value.isLive) return t('web.stream.blocked.offline');
    const until = session.user?.bannedUntil ? Date.parse(session.user.bannedUntil) : 0;
    if (until > now.value) return t('web.stream.blocked.banned', { time: date(until, 'time') });
    if (room.connection.value !== 'connected') return t('web.stream.blocked.reconnecting');
    return null;
  });

  function sendMessage(text: string): void {
    const reason = room.chat.send(text);
    if (reason) toasts.error(message(reason));
  }

  function sendGift(giftId: GiftId): void {
    const reason = gifts.send(giftId);
    if (reason) toasts.error(message(reason));
  }

  return {
    stream: room.stream,
    streamError: room.streamError,
    connection: room.connection,
    items: computed<readonly ChatItem[]>(() => room.feed.items.value),
    chatStatus: room.chat.status,
    viewers: room.chat.viewers,
    retryChat: room.chat.retry,
    leaderboard: gifts.leaderboard,
    balance: computed(() => session.user?.balance ?? 0),
    myId: computed(() => session.user?.id),
    blockedReason,
    sendMessage,
    sendGift,
  };
}
