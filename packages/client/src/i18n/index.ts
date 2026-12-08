import type { Catalog } from '@encore/i18n';
import { en } from './en';

/** Shared strings: apps pass this catalog to `createAppI18n` with their own (ADR-005). */
export const clientCatalog: Catalog<typeof en> = { en, load: { ar: () => import('./ar') } };
