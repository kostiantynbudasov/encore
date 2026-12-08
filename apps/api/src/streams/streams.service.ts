import { Injectable } from '@nestjs/common';
import type { StreamDto } from '@encore/contracts';
import { DomainError } from '@encore/domain';
import { PrismaService } from '../infrastructure/prisma.service.js';

const STREAM_FIELDS = { id: true, title: true, streamerName: true, isLive: true } as const;

/** Read side for streams (FR-STREAM-01, FR-STREAM-02). */
@Injectable()
export class StreamsService {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<StreamDto[]> {
    return this.prisma.stream.findMany({
      select: STREAM_FIELDS,
      orderBy: [{ isLive: 'desc' }, { title: 'asc' }],
    });
  }

  async get(id: string): Promise<StreamDto> {
    const stream = await this.prisma.stream.findUnique({ where: { id }, select: STREAM_FIELDS });
    if (!stream) throw new DomainError('NOT_FOUND', 'Stream not found.');
    return stream;
  }
}
