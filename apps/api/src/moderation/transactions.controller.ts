import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { TransactionsPage } from '@encore/contracts';
import { AuthGuard, ModeratorGuard } from '../auth/auth.guard.js';
import { TransactionsQueryDto } from './moderation.dto.js';
import { TransactionsService } from './transactions.service.js';

@Controller('transactions')
@UseGuards(AuthGuard, ModeratorGuard)
export class TransactionsController {
  constructor(private readonly transactions: TransactionsService) {}

  /** FR-MOD-04, NFR-SEC-02. */
  @Get()
  page(@Query() query: TransactionsQueryDto): Promise<TransactionsPage> {
    return this.transactions.page(query);
  }
}
