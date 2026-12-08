import { clientCatalog } from '@encore/client';
import { type Catalog, createAppI18n } from '@encore/i18n';
import { uiCatalog } from '@encore/ui';
import { en } from './en';

export const adminCatalog: Catalog<typeof en> = { en, load: { ar: () => import('./ar') } };

/** Every layer's strings; Arabic is fetched as separate chunks the first time it is chosen. */
export const appI18n = createAppI18n([uiCatalog, clientCatalog, adminCatalog]);
