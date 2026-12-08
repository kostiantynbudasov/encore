import { Injectable } from '@nestjs/common';
import type { Message, MessageRepository } from '@encore/domain';
import { PrismaService } from './prisma.service.js';
import { toMessage } from './row-mappers.js';

@Injectable()
export class PrismaMessageRepository implements MessageRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: { streamId: string; userId: string; text: string }): Promise<Message> {
    const row = await this.prisma.message.create({
      data: input,
      include: { user: { select: { nickname: true } } },
    });
    return toMessage(row);
  }

  async softDelete(id: string, at: Date): Promise<{ streamId: string } | null> {
    // One conditional UPDATE: a second, concurrent delete matches no row.
    const rows = await this.prisma.message.updateManyAndReturn({
      where: { id, deletedAt: null },
      data: { deletedAt: at },
      select: { streamId: true },
    });
    return rows[0] ?? null;
  }
}
