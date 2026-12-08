/**
 * Seed data (SPEC.md §4): 3 streams, 1 moderator, 40 viewers,
 * 10,000 gift transactions and a short chat history per stream.
 * Runs only on an empty database so restarts keep user data.
 */
import './env.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { GIFTS, STARTING_BALANCE } from '@encore/domain';
import { PrismaClient } from './generated/prisma/client.js';

const TRANSACTIONS = 10_000;
const VIEWERS = 40;

// Deterministic pseudo-random numbers so every seed looks the same.
let state = 42;
function random(): number {
  state = (state * 1_103_515_245 + 12_345) % 2 ** 31;
  return state / 2 ** 31;
}
function pick<T>(items: readonly T[]): T {
  return items[Math.floor(random() * items.length)] as T;
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main(): Promise<void> {
  if ((await prisma.user.count()) > 0) {
    console.log('Seed skipped: database is not empty.');
    return;
  }

  const moderatorNickname = process.env.SEED_MODERATOR_NICKNAME ?? 'moderator';
  await prisma.user.create({
    data: {
      nickname: moderatorNickname,
      nicknameKey: moderatorNickname.toLowerCase(),
      role: 'moderator',
      balance: STARTING_BALANCE,
    },
  });

  const streams = await prisma.stream.createManyAndReturn({
    data: [
      { title: 'Late-night synthwave session', streamerName: 'nova_beats' },
      { title: 'Speedrunning retro platformers', streamerName: 'pixel_pete' },
      { title: 'Cooking ramen from scratch', streamerName: 'chef_mika', isLive: false },
    ],
  });

  const viewers = await prisma.user.createManyAndReturn({
    data: Array.from({ length: VIEWERS }, (_, i) => {
      const nickname = `viewer_${String(i + 1).padStart(2, '0')}`;
      return { nickname, nicknameKey: nickname, balance: STARTING_BALANCE };
    }),
  });

  const now = Date.now();
  const thirtyDays = 30 * 24 * 60 * 60 * 1000;
  const transactions = Array.from({ length: TRANSACTIONS }, () => {
    const gift = pick(GIFTS);
    return {
      streamId: pick(streams).id,
      fromUserId: pick(viewers).id,
      giftId: gift.id,
      amount: gift.price,
      createdAt: new Date(now - Math.floor(random() * thirtyDays)),
    };
  });
  await prisma.giftTransaction.createMany({ data: transactions });

  const lines = [
    'hi everyone!',
    'this is great',
    'lol',
    'what song is this?',
    'gg',
    'hello from Kraków',
  ];
  await prisma.message.createMany({
    data: streams.flatMap((stream) =>
      Array.from({ length: 20 }, (_, i) => ({
        streamId: stream.id,
        userId: pick(viewers).id,
        text: pick(lines),
        createdAt: new Date(now - (20 - i) * 60_000),
      })),
    ),
  });

  console.log(
    `Seeded ${streams.length} streams, ${viewers.length + 1} users, ${TRANSACTIONS} transactions.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
