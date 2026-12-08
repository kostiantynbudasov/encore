import { Module } from '@nestjs/common';
import { StreamsModule } from '../streams/streams.module.js';
import { GiftsController } from './gifts.controller.js';
import { GiftsGateway } from './gifts.gateway.js';
import { GiftsService } from './gifts.service.js';

/** FR-GIFT-01..07. */
@Module({
  imports: [StreamsModule],
  controllers: [GiftsController],
  providers: [GiftsService, GiftsGateway],
})
export class GiftsModule {}
