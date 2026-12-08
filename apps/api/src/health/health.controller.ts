import { Controller, Get } from '@nestjs/common';

/** Liveness check for Docker (NFR-OPS-01). */
@Controller('health')
export class HealthController {
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
