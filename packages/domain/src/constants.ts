/** Domain constants from SPEC.md §4. */
export const STARTING_BALANCE = 1_000;
export const NICKNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const MESSAGE_MAX_LENGTH = 300;
export const CHAT_HISTORY_SIZE = 50;
export const LEADERBOARD_SIZE = 5;
export const BAN_MINUTES_MIN = 1;
export const BAN_MINUTES_MAX = 1_440;

export interface RateLimit {
  limit: number;
  windowMs: number;
}

export const CHAT_RATE_LIMIT: RateLimit = { limit: 5, windowMs: 10_000 };
export const GIFT_RATE_LIMIT: RateLimit = { limit: 1, windowMs: 1_000 };
