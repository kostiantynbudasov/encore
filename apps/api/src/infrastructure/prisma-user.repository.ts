import { Injectable } from '@nestjs/common';
import type { User, UserRepository } from '@encore/domain';
import { PrismaService } from './prisma.service.js';
import { toUser } from './row-mappers.js';

/** Nicknames are unique through the lower-cased `nicknameKey` column. */
@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { id } });
    return row ? toUser(row) : null;
  }

  async findByNickname(nickname: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({
      where: { nicknameKey: nickname.toLowerCase() },
    });
    return row ? toUser(row) : null;
  }

  async findOrCreateViewer(input: { nickname: string; balance: number }): Promise<User> {
    const nicknameKey = input.nickname.toLowerCase();
    // An upsert on the unique key, so two first sign-ins at once still create one user.
    const row = await this.prisma.user.upsert({
      where: { nicknameKey },
      update: {},
      create: { nickname: input.nickname, nicknameKey, balance: input.balance },
    });
    return toUser(row);
  }

  async setBannedUntil(id: string, until: Date): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { bannedUntil: until } });
  }
}
