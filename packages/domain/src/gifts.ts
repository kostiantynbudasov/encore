/** Gift catalog (SPEC.md §4). A constant, not a database table. */
export const GIFTS = [
  { id: 'rose', name: 'Rose', price: 10 },
  { id: 'clap', name: 'Clap', price: 25 },
  { id: 'star', name: 'Star', price: 50 },
  { id: 'cake', name: 'Cake', price: 100 },
  { id: 'rocket', name: 'Rocket', price: 250 },
  { id: 'crown', name: 'Crown', price: 500 },
] as const;

export type Gift = (typeof GIFTS)[number];
export type GiftId = Gift['id'];

export const GIFT_IDS: readonly GiftId[] = GIFTS.map((gift) => gift.id);

export function findGift(id: string): Gift | undefined {
  return GIFTS.find((gift) => gift.id === id);
}
