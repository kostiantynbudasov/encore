import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { TokenService } from '../auth/token.service.js';
import { type RealtimeServer, userRoom } from './rooms.js';

/**
 * The one Socket.IO server all gateways share (ADR-002). It applies the configured CORS
 * origins, rejects a handshake without a valid token (FR-AUTH-02) and puts every socket
 * into its user's room.
 */
export class RealtimeIoAdapter extends IoAdapter {
  constructor(
    private readonly context: INestApplicationContext,
    private readonly corsOrigins: string[],
  ) {
    super(context);
  }

  override createIOServer(
    port: number,
    options?: Parameters<IoAdapter['createIOServer']>[1],
  ): RealtimeServer {
    const server = super.createIOServer(port, {
      ...options,
      cors: { origin: this.corsOrigins },
    } as Parameters<IoAdapter['createIOServer']>[1]) as RealtimeServer;
    const tokens = this.context.get(TokenService);

    server.use((socket, next) => {
      const token: unknown = socket.handshake.auth?.token;
      tokens
        .verify(typeof token === 'string' ? token : undefined)
        .then((user) => {
          socket.data.user = user;
          next();
        })
        .catch(() => next(new Error('UNAUTHORIZED')));
    });
    server.on('connection', (socket) => void socket.join(userRoom(socket.data.user.id)));
    return server;
  }
}
