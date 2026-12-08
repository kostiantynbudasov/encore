import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { ChatModule } from './chat/chat.module.js';
import { requestId } from './common/request-id.middleware.js';
import { ConfigModule } from './config.js';
import { GiftsModule } from './gifts/gifts.module.js';
import { HealthController } from './health/health.controller.js';
import { InfrastructureModule } from './infrastructure/infrastructure.module.js';
import { ModerationModule } from './moderation/moderation.module.js';
import { StreamsModule } from './streams/streams.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule,
    InfrastructureModule,
    AuthModule,
    UsersModule,
    StreamsModule,
    ChatModule,
    GiftsModule,
    ModerationModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(requestId).forRoutes('*');
  }
}
