import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import type { StreamDto } from '@encore/contracts';
import { AuthGuard } from '../auth/auth.guard.js';
import { StreamsService } from './streams.service.js';

@Controller('streams')
@UseGuards(AuthGuard)
export class StreamsController {
  constructor(private readonly streams: StreamsService) {}

  /** FR-STREAM-01. */
  @Get()
  list(): Promise<StreamDto[]> {
    return this.streams.list();
  }

  /** FR-STREAM-02. */
  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<StreamDto> {
    return this.streams.get(id);
  }
}
