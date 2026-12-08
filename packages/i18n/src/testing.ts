import { createAppI18n, type Catalog } from './create';

/** An English i18n plugin for component tests: `config.global.plugins = [testI18n([...])]`. */
export function testI18n(catalogs: Catalog[]) {
  return createAppI18n(catalogs).plugin;
}
