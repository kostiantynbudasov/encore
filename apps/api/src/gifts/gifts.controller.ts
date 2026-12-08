import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import type { LeaderboardEntryDto } from '@encore/contracts';
import { AuthGuard } from '../auth/auth.guard.js';
import { GiftsService } from './gifts.service.js';

@Controller('streams/:id/leaderboard')
@UseGuards(AuthGuard)
export class GiftsController {
  constructor(private readonly gifts: GiftsService) {}

  /** FR-GIFT-07. */
  @Get()
  leaderboard(@Param('id', ParseUUIDPipe) streamId: string): Promise<LeaderboardEntryDto[]> {
    return this.gifts.leaderboard(streamId);
  }
}
