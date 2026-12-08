import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { ClientToServerEvents, LoginResponse, ServerToClientEvents } from '@encore/contracts';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { PrismaService } from '../src/infrastructure/prisma.service.js';

export type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface TestApp {
  app: INestApplication;
  prisma: PrismaService;
  url: string;
  close(): Promise<void>;
}

/** Boots the real app (same pipeline as main.ts) on a random port against the test database. */
export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app, ['http://localhost:8080']);
  await app.listen(0);
  const address = app.getHttpServer().address() as { port: number };
  return {
    app,
    prisma: app.get(PrismaService),
    url: `http://localhost:${address.port}`,
    close: () => app.close(),
  };
}

export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE gift_transactions, messages, streams, users RESTART IDENTITY CASCADE',
  );
}

export async function createStream(prisma: PrismaService, title = 'Test stream') {
  return prisma.stream.create({ data: { title, streamerName: 'nova' } });
}

export async function createModerator(prisma: PrismaService, nickname = 'mod') {
  return prisma.user.create({
    data: { nickname, nicknameKey: nickname.toLowerCase(), role: 'moderator', balance: 1000 },
  });
}

export async function login(app: INestApplication, nickname: string): Promise<LoginResponse> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ nickname })
    .expect(200);
  return res.body as LoginResponse;
}

export function connect(url: string, token?: string): ClientSocket {
  return io(url, {
    auth: token ? { token } : {},
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
  });
}

export function connected(socket: ClientSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve());
    socket.once('connect_error', reject);
  });
}

/** Resolves with the next payload of an event, or rejects after a timeout. */
export function next<E extends keyof ServerToClientEvents>(
  socket: ClientSocket,
  event: E,
  timeoutMs = 2000,
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
    // Socket.IO's typed `once` cannot express the generic listener here.
    (socket as unknown as { once(e: string, cb: (payload: never) => void): void }).once(
      event,
      (payload) => {
        clearTimeout(timer);
        resolve(payload);
      },
    );
  });
}

export async function moderatorLogin(
  app: INestApplication,
  nickname = 'mod',
): Promise<LoginResponse> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/moderator-login')
    .send({ nickname, accessCode: 'test-code' })
    .expect(200);
  return res.body as LoginResponse;
}
