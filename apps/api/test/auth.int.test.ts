import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createModerator, createTestApp, login, resetDatabase, type TestApp } from './helpers.js';

describe('Auth API', () => {
  let t: TestApp;
  const http = () => request(t.app.getHttpServer());

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());
  beforeEach(() => resetDatabase(t.prisma));

  it('[NFR-OPS-01] GET /api/health responds ok', async () => {
    const res = await http().get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('[FR-AUTH-01] creates a viewer with 1,000 coins on first sign-in', async () => {
    const { token, user } = await login(t.app, 'Alice');
    expect(token).toEqual(expect.any(String));
    expect(user).toMatchObject({
      nickname: 'Alice',
      role: 'viewer',
      balance: 1000,
      bannedUntil: null,
    });
  });

  it('[FR-AUTH-01] nicknames are case-insensitive: the same account signs in again', async () => {
    const first = await login(t.app, 'Alice');
    const second = await login(t.app, 'alice');
    expect(second.user.id).toBe(first.user.id);
    expect(second.user.nickname).toBe('Alice');
  });

  it('[FR-AUTH-01][NFR-SEC-01] rejects an invalid nickname with VALIDATION_ERROR', async () => {
    const res = await http().post('/api/auth/login').send({ nickname: 'a b' }).expect(400);
    expect(res.body).toMatchObject({ code: 'VALIDATION_ERROR', requestId: expect.any(String) });
  });

  it('[FR-AUTH-02] /me needs a valid token and returns the profile', async () => {
    await http().get('/api/me').expect(401);
    const bad = await http().get('/api/me').set('Authorization', 'Bearer nope').expect(401);
    expect(bad.body.code).toBe('UNAUTHORIZED');
    const { token, user } = await login(t.app, 'bob');
    const me = await http().get('/api/me').set('Authorization', `Bearer ${token}`).expect(200);
    expect(me.body).toEqual(user);
  });

  it('[FR-AUTH-03] signs a seeded moderator in with the access code', async () => {
    await createModerator(t.prisma, 'mod');
    const res = await http()
      .post('/api/auth/moderator-login')
      .send({ nickname: 'MOD', accessCode: 'test-code' })
      .expect(200);
    expect(res.body.user.role).toBe('moderator');
  });

  it('[FR-AUTH-03] refuses a wrong code or a viewer account', async () => {
    await createModerator(t.prisma, 'mod');
    await login(t.app, 'alice');
    const wrongCode = await http()
      .post('/api/auth/moderator-login')
      .send({ nickname: 'mod', accessCode: 'nope' })
      .expect(403);
    expect(wrongCode.body.code).toBe('FORBIDDEN');
    await http()
      .post('/api/auth/moderator-login')
      .send({ nickname: 'alice', accessCode: 'test-code' })
      .expect(403);
  });

  it('[FR-ERR-01][NFR-OPS-03] unknown routes return the uniform error body with the request id header', async () => {
    const res = await http().get('/api/nope').expect(404);
    expect(res.body).toMatchObject({ code: 'NOT_FOUND', requestId: expect.any(String) });
    expect(res.headers['x-request-id']).toBe(res.body.requestId);
  });
});
