import { describe, expect, it } from 'vitest';
import { FakeAccessCode, InMemoryUsers, makeUser } from '../testing/fakes.js';
import { signInModerator, signInViewer } from './sign-in.js';

describe('signInViewer', () => {
  it('[FR-AUTH-01] creates a viewer with 1,000 coins, then signs the same account in case-insensitively', async () => {
    const users = new InMemoryUsers();
    const created = await signInViewer({ users }, { nickname: 'Alice' });
    expect(created).toMatchObject({ nickname: 'Alice', role: 'viewer', balance: 1000 });
    const again = await signInViewer({ users }, { nickname: 'alice' });
    expect(again.id).toBe(created.id);
  });

  it('[FR-AUTH-01] rejects an invalid nickname', async () => {
    await expect(
      signInViewer({ users: new InMemoryUsers() }, { nickname: 'a b' }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});

describe('signInModerator', () => {
  const deps = () => ({
    users: new InMemoryUsers([
      makeUser(),
      makeUser({ id: 'u-mod', nickname: 'mod', role: 'moderator' }),
    ]),
    accessCode: new FakeAccessCode('secret'),
  });

  it('[FR-AUTH-03] signs a moderator in with the access code', async () => {
    const user = await signInModerator(deps(), { nickname: 'MOD', accessCode: 'secret' });
    expect(user.role).toBe('moderator');
  });

  it('[FR-AUTH-03] refuses a wrong code, a viewer or an unknown nickname alike', async () => {
    for (const input of [
      { nickname: 'mod', accessCode: 'wrong' },
      { nickname: 'alice', accessCode: 'secret' },
      { nickname: 'nobody', accessCode: 'secret' },
    ]) {
      await expect(signInModerator(deps(), input)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    }
  });
});
