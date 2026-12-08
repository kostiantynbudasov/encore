import { DomainError } from '@encore/domain';

export interface Cursor {
  createdAt: Date;
  id: string;
}

/** Opaque keyset cursor on (createdAt, id): stable under inserts, unlike OFFSET. */
export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(`${cursor.createdAt.toISOString()}|${cursor.id}`).toString('base64url');
}

export function decodeCursor(raw: string): Cursor {
  const [iso, id] = Buffer.from(raw, 'base64url').toString().split('|');
  const createdAt = new Date(iso ?? '');
  if (!id || Number.isNaN(createdAt.getTime())) {
    throw new DomainError('VALIDATION_ERROR', 'Invalid cursor.');
  }
  return { createdAt, id };
}
