import { ValidationPipe } from '@nestjs/common';
import { DomainError } from '@encore/domain';

/**
 * NFR-SEC-01: one pipe for REST bodies, queries and socket payloads.
 * Unknown fields are stripped, and failures become VALIDATION_ERROR like any rule violation.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidUnknownValues: true,
    exceptionFactory: (errors) => {
      const issues = errors.flatMap((e) => Object.values(e.constraints ?? {}));
      return new DomainError('VALIDATION_ERROR', issues[0] ?? 'Invalid input.', { issues });
    },
  });
}
