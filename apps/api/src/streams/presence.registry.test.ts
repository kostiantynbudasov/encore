import { describe, expect, it } from 'vitest';
import { PresenceRegistry } from './presence.registry.js';

describe('PresenceRegistry', () => {
  it('[FR-STREAM-03] counts unique users, not tabs', () => {
    const presence = new PresenceRegistry();
    expect(presence.join('s1', 'alice', 'sock-1')).toBe(1);
    expect(presence.join('s1', 'alice', 'sock-2')).toBe(1);
    expect(presence.join('s1', 'bob', 'sock-3')).toBe(2);
    expect(presence.leave('s1', 'alice', 'sock-1')).toBe(2);
    expect(presence.leave('s1', 'alice', 'sock-2')).toBe(1);
  });

  it('[FR-STREAM-03] leaveAll reports every stream the socket left', () => {
    const presence = new PresenceRegistry();
    presence.join('s1', 'alice', 'sock-1');
    presence.join('s2', 'alice', 'sock-1');
    presence.join('s2', 'bob', 'sock-2');
    expect(presence.leaveAll('alice', 'sock-1')).toEqual([
      { streamId: 's1', count: 0 },
      { streamId: 's2', count: 1 },
    ]);
    expect(presence.count('s1')).toBe(0);
  });
});
