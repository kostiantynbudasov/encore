import { Module } from '@nestjs/common';
import { PresenceRegistry } from './presence.registry.js';
import { StreamsController } from './streams.controller.js';
import { StreamsGateway } from './streams.gateway.js';
import { StreamsService } from './streams.service.js';

@Module({
  controllers: [StreamsController],
  providers: [StreamsService, StreamsGateway, PresenceRegistry],
  exports: [StreamsService],
})
export class StreamsModule {}
