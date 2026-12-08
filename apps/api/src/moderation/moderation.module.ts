import { Module } from '@nestjs/common';
import { ModerationGateway } from './moderation.gateway.js';
import { ModerationService } from './moderation.service.js';
import { TransactionsController } from './transactions.controller.js';
import { TransactionsService } from './transactions.service.js';

/** FR-MOD-01..04. */
@Module({
  controllers: [TransactionsController],
  providers: [ModerationService, ModerationGateway, TransactionsService],
})
export class ModerationModule {}
