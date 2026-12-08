import { clientCatalog } from '@encore/client';
import { testI18n } from '@encore/i18n/testing';
import { uiCatalog } from '@encore/ui';
import { config } from '@vue/test-utils';
import { adminCatalog } from './i18n';

config.global.plugins = [testI18n([uiCatalog, clientCatalog, adminCatalog])];
