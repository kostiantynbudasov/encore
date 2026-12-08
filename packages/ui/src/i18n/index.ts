import type { Catalog } from '@encore/i18n';
import { en } from './en';

/** The kit's catalog: apps pass it to `createAppI18n` with their own (ADR-005). */
export const uiCatalog: Catalog<typeof en> = { en, load: { ar: () => import('./ar') } };
