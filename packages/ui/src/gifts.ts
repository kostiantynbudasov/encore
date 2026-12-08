import type { GiftId } from '@encore/domain';

/** Presentation only: the catalog itself lives in packages/domain. */
const ICONS: Record<GiftId, string> = {
  rose: '🌹',
  clap: '👏',
  star: '⭐',
  cake: '🎂',
  rocket: '🚀',
  crown: '👑',
};

export const giftIcon = (id: GiftId): string => ICONS[id];
/** The catalog key of a gift's name: `t(giftKey('rose'))`. */
export const giftKey = (id: GiftId): string => `ui.gifts.${id}`;
