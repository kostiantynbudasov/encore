import { Global, Module } from '@nestjs/common';

/** Environment variables, read and validated once at startup. */
export interface AppConfig {
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  moderatorAccessCode: string;
  corsOrigins: string[];
}

export const APP_CONFIG = Symbol('APP_CONFIG');

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

export function loadConfig(): AppConfig {
  return {
    port: Number(process.env.PORT ?? 3000),
    databaseUrl: required('DATABASE_URL'),
    jwtSecret: required('JWT_SECRET'),
    moderatorAccessCode: required('MODERATOR_ACCESS_CODE'),
    corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:8080,http://localhost:8081')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}

@Global()
@Module({
  providers: [{ provide: APP_CONFIG, useFactory: loadConfig }],
  exports: [APP_CONFIG],
})
export class ConfigModule {}
