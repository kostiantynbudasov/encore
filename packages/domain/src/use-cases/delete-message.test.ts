import { describe, expect, it } from 'vitest';
import { FakeClock, InMemoryMessages, InMemoryUsers, makeUser } from '../testing/fakes.js';
import { deleteMessage } from './delete-message.js';

async function setup() {
  const clock = new FakeClock();
  const users = new InMemoryUsers([
    makeUser(),
    makeUser({ id: 'u-mod', nickname: 'mod', role: 'moderator' }),
  ]);
  const messages = new InMemoryMessages(users, clock);
  const message = await messages.create({ streamId: 's1', userId: 'u-alice', text: 'rude' });
  return { deps: { users, messages, clock }, messages, message };
}

describe('deleteMessage', () => {
  it('[FR-MOD-02] a moderator soft-deletes a message and learns its stream', async () => {
    const { deps, messages, message } = await setup();
    const result = await deleteMessage(deps, { moderatorId: 'u-mod', messageId: message.id });
    expect(result).toEqual({ streamId: 's1', messageId: message.id });
    expect(messages.deleted.has(message.id)).toBe(true);
  });

  it('[NFR-SEC-02] a viewer cannot delete messages', async () => {
    const { deps, message } = await setup();
    await expect(
      deleteMessage(deps, { moderatorId: 'u-alice', messageId: message.id }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('[FR-MOD-02] deleting a missing or already deleted message is NOT_FOUND', async () => {
    const { deps, message } = await setup();
    await deleteMessage(deps, { moderatorId: 'u-mod', messageId: message.id });
    await expect(
      deleteMessage(deps, { moderatorId: 'u-mod', messageId: message.id }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
