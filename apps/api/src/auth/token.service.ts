import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DomainError, type Role } from '@encore/domain';
import type { AuthUser } from './auth.types.js';

interface TokenPayload {
  sub: string;
  role: Role;
}

/** Signs and verifies session tokens for REST and the WebSocket handshake (FR-AUTH-02). */
@Injectable()
export class TokenService {
  constructor(private readonly jwt: JwtService) {}

  sign(user: AuthUser): Promise<string> {
    const payload: TokenPayload = { sub: user.id, role: user.role };
    return this.jwt.signAsync(payload);
  }

  async verify(token: string | undefined): Promise<AuthUser> {
    if (!token) throw new DomainError('UNAUTHORIZED', 'Sign in to continue.');
    try {
      const payload = await this.jwt.verifyAsync<TokenPayload>(token);
      return { id: payload.sub, role: payload.role };
    } catch {
      throw new DomainError('UNAUTHORIZED', 'Your session has expired. Sign in again.');
    }
  }
}
