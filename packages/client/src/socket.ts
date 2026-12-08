import type { ClientToServerEvents, ServerToClientEvents } from '@encore/contracts';
import { io, type Socket } from 'socket.io-client';
import { readonly, ref, shallowRef } from 'vue';

export type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
/** The part of the socket that stream logic uses; tests pass a fake with this shape. */
export type RealtimeSocket = Pick<ClientSocket, 'connected' | 'on' | 'off' | 'emit' | 'timeout'>;
export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting';

const socket = shallowRef<ClientSocket | null>(null);
const status = ref<ConnectionStatus>('idle');
let currentToken: string | null = null;

/**
 * One shared Socket.IO connection per session (ADR-002). Socket.IO reconnects with
 * backoff on its own; this only mirrors its state for the UI (FR-CHAT-06).
 */
export function connectSocket(token: string, onUnauthorized: () => void): ClientSocket {
  if (socket.value && currentToken === token) return socket.value;
  disconnectSocket();
  currentToken = token;
  status.value = 'connecting';

  const s: ClientSocket = io({ auth: { token }, transports: ['websocket'] });
  s.on('connect', () => (status.value = 'connected'));
  s.on('disconnect', (reason) => {
    status.value = reason === 'io client disconnect' ? 'idle' : 'reconnecting';
  });
  s.on('connect_error', (err) => {
    if (err.message === 'UNAUTHORIZED') {
      disconnectSocket();
      onUnauthorized();
      return;
    }
    status.value = 'reconnecting';
  });
  socket.value = s;
  return s;
}

export function disconnectSocket(): void {
  socket.value?.removeAllListeners();
  socket.value?.disconnect();
  socket.value = null;
  currentToken = null;
  status.value = 'idle';
}

export function useConnectionStatus() {
  return readonly(status);
}
