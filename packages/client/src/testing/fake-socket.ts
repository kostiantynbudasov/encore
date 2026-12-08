import type { JoinAck } from '@encore/contracts';
import type { RealtimeSocket } from '../socket';

type Listener = (payload?: unknown) => void;

/** A Socket.IO stand-in for unit tests: records emits and lets a test push server events. */
export class FakeSocket {
  connected = true;
  joinAck: JoinAck = { ok: true, viewers: 1 };
  /** When set, `stream:join` gets no acknowledgement and the timeout fires. */
  joinTimesOut = false;
  readonly timeouts: number[] = [];
  readonly emitted: Array<[string, unknown]> = [];
  private readonly listeners = new Map<string, Set<Listener>>();

  on(event: string, listener: Listener): this {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)?.add(listener);
    return this;
  }

  off(event: string, listener: Listener): this {
    this.listeners.get(event)?.delete(listener);
    return this;
  }

  emit(event: string, payload: unknown): this {
    this.emitted.push([event, payload]);
    return this;
  }

  /** `socket.timeout(ms).emitWithAck(...)`: the timeout is recorded, the fake answers at once. */
  timeout(ms: number): this {
    this.timeouts.push(ms);
    return this;
  }

  async emitWithAck(event: string, payload: unknown): Promise<JoinAck> {
    this.emitted.push([event, payload]);
    if (this.joinTimesOut) throw new Error('operation has timed out');
    return this.joinAck;
  }

  /** Delivers a server event to the listeners. */
  server(event: string, payload?: unknown): void {
    this.listeners.get(event)?.forEach((listener) => listener(payload));
  }

  emits(event: string): unknown[] {
    return this.emitted.filter(([name]) => name === event).map(([, payload]) => payload);
  }

  get typed(): RealtimeSocket {
    return this as unknown as RealtimeSocket;
  }
}
