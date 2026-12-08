import { testI18n } from '@encore/i18n/testing';
import { config } from '@vue/test-utils';
import { uiCatalog } from './i18n';

// Every mounted component gets English messages, like an app on its source language.
config.global.plugins = [testI18n([uiCatalog])];
