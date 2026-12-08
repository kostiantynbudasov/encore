import { Injectable } from '@nestjs/common';
import type { Stream, StreamRepository } from '@encore/domain';
import { PrismaService } from './prisma.service.js';

@Injectable()
export class PrismaStreamRepository implements StreamRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<Stream | null> {
    return this.prisma.stream.findUnique({
      where: { id },
      select: { id: true, title: true, streamerName: true, isLive: true },
    });
  }
}
