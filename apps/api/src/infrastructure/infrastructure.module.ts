import { Global, Module } from '@nestjs/common';
import { CHAT_RATE_LIMIT, type Clock, GIFT_RATE_LIMIT } from '@encore/domain';
import { EnvAccessCodeVerifier } from './access-code.verifier.js';
import { PrismaGiftLedger } from './prisma-gift.ledger.js';
import { PrismaMessageRepository } from './prisma-message.repository.js';
import { PrismaStreamRepository } from './prisma-stream.repository.js';
import { PrismaUserRepository } from './prisma-user.repository.js';
import { PrismaService } from './prisma.service.js';
import { SlidingWindowRateLimiter } from './sliding-window-rate-limiter.js';
import {
  ACCESS_CODE_VERIFIER,
  CHAT_RATE_LIMITER,
  CLOCK,
  GIFT_LEDGER,
  GIFT_RATE_LIMITER,
  MESSAGE_REPOSITORY,
  STREAM_REPOSITORY,
  USER_REPOSITORY,
} from './tokens.js';

const systemClock: Clock = { now: () => new Date() };

/** Adapters for every domain port (ADR-001). Feature modules depend on the tokens only. */
@Global()
@Module({
  providers: [
    PrismaService,
    { provide: CLOCK, useValue: systemClock },
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: STREAM_REPOSITORY, useClass: PrismaStreamRepository },
    { provide: MESSAGE_REPOSITORY, useClass: PrismaMessageRepository },
    { provide: GIFT_LEDGER, useClass: PrismaGiftLedger },
    { provide: ACCESS_CODE_VERIFIER, useClass: EnvAccessCodeVerifier },
    {
      provide: CHAT_RATE_LIMITER,
      inject: [CLOCK],
      useFactory: (clock: Clock) => new SlidingWindowRateLimiter(CHAT_RATE_LIMIT, clock),
    },
    {
      provide: GIFT_RATE_LIMITER,
      inject: [CLOCK],
      useFactory: (clock: Clock) => new SlidingWindowRateLimiter(GIFT_RATE_LIMIT, clock),
    },
  ],
  exports: [
    PrismaService,
    CLOCK,
    USER_REPOSITORY,
    STREAM_REPOSITORY,
    MESSAGE_REPOSITORY,
    GIFT_LEDGER,
    ACCESS_CODE_VERIFIER,
    CHAT_RATE_LIMITER,
    GIFT_RATE_LIMITER,
  ],
})
export class InfrastructureModule {}
