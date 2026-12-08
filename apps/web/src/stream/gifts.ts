import type { GiftId, LeaderboardEntryDto, ServerToClientEvents } from '@encore/contracts';
import type { Feed, PendingActions, RealtimeSocket } from '@encore/client';
import { findGift } from '@encore/domain';
import type { UserMessage } from '@encore/i18n';
import { giftKey } from '@encore/ui';
import { computed, ref } from 'vue';

export interface GiftsDeps {
  socket: RealtimeSocket;
  streamId: string;
  feed: Feed;
  pending: PendingActions;
  me: () => { id: string; nickname: string } | null;
  /** The balance the server last reported, read once at start. */
  serverBalance: () => number;
  /** Writes the balance shown in the UI. */
  showBalance: (balance: number) => void;
  /** Re-reads the balance from the server, after a reconnect. */
  loadBalance: () => Promise<number>;
  loadLeaderboard: (streamId: string) => Promise<LeaderboardEntryDto[]>;
  newId?: () => string;
}

/**
 * Optimistic gifts (FR-GIFT-02..04, 08) and the leaderboard (FR-GIFT-07), ADR-003.
 *
 * The shown balance is always `last server balance − prices of gifts in flight`, so a
 * server update for one gift never wipes the optimistic deduction of another, and a
 * rejection restores exactly that gift's price.
 *
 * A gift in flight survives a dropped connection: the server records each `clientId` once,
 * so after the rejoin it is sent again and either goes through or returns the first result.
 * The balance is re-read only when nothing is in flight, so the read cannot race a gift.
 */
export function createGifts(deps: GiftsDeps) {
  const inFlight = ref(new Map<string, number>());
  const leaderboard = ref<LeaderboardEntryDto[]>([]);
  let confirmedBalance = deps.serverBalance();
  /** Set on reconnect: `confirmedBalance` may be old until the server says otherwise. */
  let balanceStale = false;
  /** Bumped by every `balance:updated`, so an older HTTP read never overwrites a newer push. */
  let balanceVersion = 0;
  const newId = deps.newId ?? (() => crypto.randomUUID());

  const pendingTotal = computed(() => [...inFlight.value.values()].reduce((a, b) => a + b, 0));
  const render = () => deps.showBalance(confirmedBalance - pendingTotal.value);

  function land(clientId: string): boolean {
    if (!inFlight.value.has(clientId)) return false;
    const next = new Map(inFlight.value);
    next.delete(clientId);
    inFlight.value = next;
    return true;
  }

  const onGiftSent: ServerToClientEvents['gift:sent'] = (gift) => {
    if (gift.streamId !== deps.streamId) return;
    const mine = gift.clientId !== undefined && land(gift.clientId);
    if (mine && gift.clientId) deps.pending.settle(gift.clientId);
    deps.feed.confirm({ ...gift, kind: 'gift' });
    // Until `balance:updated` arrives, assume the server charged the catalog price.
    if (mine) {
      confirmedBalance -= gift.amount;
      render();
    }
  };

  const onBalance: ServerToClientEvents['balance:updated'] = ({ balance }) => {
    balanceVersion++;
    balanceStale = false;
    confirmedBalance = balance;
    render();
  };

  /** FR-CHAT-06: re-reads the balance after a reconnect, once no gift of this page is in flight. */
  function refreshBalanceIfSettled(): void {
    if (!balanceStale || inFlight.value.size > 0) return;
    balanceStale = false;
    const version = balanceVersion;
    deps.loadBalance().then(
      (balance) => {
        if (version !== balanceVersion) return;
        confirmedBalance = balance;
        render();
      },
      () => {
        // The next `balance:updated` corrects it.
      },
    );
  }

  const onLeaderboard: ServerToClientEvents['leaderboard:updated'] = ({ streamId, entries }) => {
    if (streamId === deps.streamId) leaderboard.value = entries;
  };

  async function refreshLeaderboard(): Promise<void> {
    try {
      leaderboard.value = await deps.loadLeaderboard(deps.streamId);
    } catch {
      // Secondary data: the next live update fills it in.
    }
  }

  /** FR-CHAT-06: after a reconnect, the balance and the leaderboard may have moved. */
  async function resync(): Promise<void> {
    balanceStale = true;
    refreshBalanceIfSettled();
    await refreshLeaderboard();
  }

  function start(): void {
    deps.socket.on('gift:sent', onGiftSent);
    deps.socket.on('balance:updated', onBalance);
    deps.socket.on('leaderboard:updated', onLeaderboard);
    deps.socket.on('connect', resync);
    if (deps.socket.connected) void refreshLeaderboard();
  }

  function stop(): void {
    deps.socket.off('gift:sent', onGiftSent);
    deps.socket.off('balance:updated', onBalance);
    deps.socket.off('leaderboard:updated', onLeaderboard);
    deps.socket.off('connect', resync);
  }

  /** FR-GIFT-02: deducts and shows the gift at once. Returns why it was not sent, or null. */
  function send(giftId: GiftId): UserMessage | null {
    const gift = findGift(giftId);
    if (!gift) return { key: 'common.errors.VALIDATION_ERROR' };
    const me = deps.me();
    if (!me) return { key: 'web.gifts.signIn' };
    if (confirmedBalance - pendingTotal.value < gift.price) {
      return { key: 'web.gifts.notEnough', params: { gift: { key: giftKey(gift.id) } } };
    }

    const clientId = newId();
    inFlight.value = new Map(inFlight.value).set(clientId, gift.price);
    render();
    deps.feed.addPending({
      kind: 'gift',
      id: `pending:${clientId}`,
      clientId,
      streamId: deps.streamId,
      fromUserId: me.id,
      nickname: me.nickname,
      giftId: gift.id,
      amount: gift.price,
      createdAt: new Date().toISOString(),
    });
    const payload = { streamId: deps.streamId, giftId: gift.id, clientId };
    deps.pending.track(clientId, {
      rollback: () => {
        land(clientId);
        deps.feed.removePending(clientId);
        render();
        refreshBalanceIfSettled();
      },
      // FR-GIFT-08: the same clientId, so the server never charges it twice.
      replay: () => deps.socket.emit('gift:send', payload),
    });
    deps.socket.emit('gift:send', payload);
    return null;
  }

  return { leaderboard, inFlightCount: computed(() => inFlight.value.size), start, stop, send };
}
