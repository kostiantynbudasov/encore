import type { GiftTransactionDto, MessageDto } from '@encore/contracts';
import { GIFTS } from '@encore/domain';
import type { ClientSocket } from '@encore/client';

export interface StormOptions {
  socket: ClientSocket;
  streamId: string;
  /** Events per second. */
  rate: number;
  durationMs: number;
  /** Share of events that are gifts (they animate), 0–1. */
  giftShare?: number;
}

const WORDS = 'wow nice gg lol this set is amazing hello from the back row play it again'.split(
  ' ',
);

/**
 * A chat storm for performance work (ADR-006): synthetic `chat:message` and `gift:sent`
 * events delivered to the page's real socket listeners, so they take the same path as
 * server events (socket handler → feed → Vue → DOM).
 *
 * Each event is dispatched as its own task through a MessageChannel, like WebSocket frames,
 * which the browser also delivers one task each. Dispatching them in one synchronous loop
 * would let Vue merge them into one render and hide exactly the cost being measured.
 * Network and server costs are not part of this; it measures the client.
 */
export function runStorm(options: StormOptions): Promise<number> {
  const { socket, streamId, rate, durationMs, giftShare = 0.1 } = options;
  const channel = new MessageChannel();
  let sent = 0;
  let n = 0;

  const deliver = (): void => {
    n++;
    const createdAt = new Date().toISOString();
    const nickname = `bot_${n % 97}`;
    if (Math.random() < giftShare) {
      const gift = GIFTS[n % GIFTS.length]!;
      const event: GiftTransactionDto = {
        id: `storm-g-${n}`,
        streamId,
        fromUserId: `u-${nickname}`,
        nickname,
        giftId: gift.id,
        amount: gift.price,
        createdAt,
      };
      socket.listeners('gift:sent').forEach((listener) => listener(event));
    } else {
      const words = 3 + (n % 12);
      const event: MessageDto = {
        id: `storm-m-${n}`,
        streamId,
        userId: `u-${nickname}`,
        nickname,
        text: Array.from({ length: words }, (_, i) => WORDS[(n + i) % WORDS.length]).join(' '),
        createdAt,
      };
      socket.listeners('chat:message').forEach((listener) => listener(event));
    }
  };
  channel.port1.onmessage = deliver;

  return new Promise((resolve) => {
    const start = performance.now();
    const timer = setInterval(() => {
      const elapsed = performance.now() - start;
      const due = Math.min(
        Math.floor((elapsed / 1000) * rate),
        Math.floor((durationMs / 1000) * rate),
      );
      for (; sent < due; sent++) channel.port2.postMessage(null);
      if (elapsed >= durationMs) {
        clearInterval(timer);
        // Let the queued events run before reporting.
        setTimeout(() => {
          channel.port1.close();
          resolve(sent);
        }, 50);
      }
    }, 10);
  });
}
