import type { GiftId } from '@encore/domain';

/** UI kit strings (ADR-005). English is the source; other languages copy its shape. */
export const en = {
  ui: {
    coins: '{count} coin | {count} coins',
    gifts: {
      rose: 'Rose',
      clap: 'Clap',
      star: 'Star',
      cake: 'Cake',
      rocket: 'Rocket',
      crown: 'Crown',
    } satisfies Record<GiftId, string>,
    giftCard: { label: 'Send {gift} for {coins}' },
    chat: { giftSent: 'sent {gift} · {coins}' },
    streams: {
      loading: 'Loading streams…',
      empty: 'No streams yet.',
      live: 'LIVE',
      offline: 'Offline',
      retry: 'Try again',
    },
    toast: { dismiss: 'Dismiss notification' },
    locale: { label: 'Language' },
  },
};
