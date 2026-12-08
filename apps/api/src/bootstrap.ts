import type { INestApplication } from '@nestjs/common';
import { HttpExceptionFilter } from './common/http-exception.filter.js';
import { createValidationPipe } from './common/validation.js';
import { RealtimeIoAdapter } from './realtime/io.adapter.js';

/** Shared by main.ts and the integration tests, so both run the same pipeline. */
export function configureApp(app: INestApplication, corsOrigins: string[]): void {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: corsOrigins });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useWebSocketAdapter(new RealtimeIoAdapter(app, corsOrigins));
  app.enableShutdownHooks();
}
