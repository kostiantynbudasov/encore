// Must stay the first import: it loads the root .env before anything reads it.
import './env.js';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './bootstrap.js';
import { APP_CONFIG, type AppConfig } from './config.js';

async function main(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get<AppConfig>(APP_CONFIG);
  configureApp(app, config.corsOrigins);
  await app.listen(config.port);
}

main().catch((error: unknown) => {
  new Logger('Bootstrap').error(error);
  process.exit(1);
});
