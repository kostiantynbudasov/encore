import { createHash, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { AccessCodeVerifier } from '@encore/domain';
import { APP_CONFIG, type AppConfig } from '../config.js';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/** Checks the moderator access code from the environment (FR-AUTH-03). */
@Injectable()
export class EnvAccessCodeVerifier implements AccessCodeVerifier {
  private readonly expected: Buffer;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.expected = digest(config.moderatorAccessCode);
  }

  verify(code: string): boolean {
    // Hashing first gives equal lengths, so the comparison takes constant time.
    return timingSafeEqual(digest(code), this.expected);
  }
}
