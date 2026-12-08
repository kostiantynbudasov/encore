import { describe, expect, it } from 'vitest';
import { FakeClock, InMemoryUsers, makeUser } from '../testing/fakes.js';
import { banUser } from './ban-user.js';

function setup() {
  const users = new InMemoryUsers([
    makeUser(),
    makeUser({ id: 'u-mod', nickname: 'mod', role: 'moderator' }),
    makeUser({ id: 'u-mod2', nickname: 'mod2', role: 'moderator' }),
  ]);
  return { deps: { users, clock: new FakeClock() }, users };
}

describe('banUser', () => {
  it('[FR-MOD-03] bans a viewer for the given minutes', async () => {
    const { deps, users } = setup();
    const result = await banUser(deps, { moderatorId: 'u-mod', userId: 'u-alice', minutes: 10 });
    expect(result.bannedUntil.toISOString()).toBe('2026-12-01T12:10:00.000Z');
    expect(users.byId.get('u-alice')?.bannedUntil).toEqual(result.bannedUntil);
  });

  it('[NFR-SEC-02] refuses when the actor is not a moderator', async () => {
    const { deps } = setup();
    await expect(
      banUser(deps, { moderatorId: 'u-alice', userId: 'u-alice', minutes: 10 }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('[FR-MOD-03] moderators cannot ban themselves or other moderators', async () => {
    const { deps } = setup();
    for (const userId of ['u-mod', 'u-mod2']) {
      await expect(
        banUser(deps, { moderatorId: 'u-mod', userId, minutes: 5 }),
      ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    }
  });

  it('[FR-MOD-03] an unknown user is NOT_FOUND', async () => {
    const { deps } = setup();
    await expect(
      banUser(deps, { moderatorId: 'u-mod', userId: 'nobody', minutes: 5 }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
