import { clientCatalog } from '@encore/client';
import { flatten, missingKeys, pluralFormIssues } from '@encore/i18n/catalog-check';
import { uiCatalog } from '@encore/ui';
import { describe, expect, it } from 'vitest';
import { adminCatalog } from '.';

const catalogs = [uiCatalog, clientCatalog, adminCatalog];
const en = Object.assign({}, ...catalogs.map((c) => c.en));
const sources = ['src', '../../packages/ui/src', '../../packages/client/src'];

describe('admin catalogs', () => {
  it('[NFR-I18N-01] defines every message key the code uses', () => {
    expect(missingKeys(en, sources)).toEqual([]);
  });

  it('[NFR-I18N-02] Arabic has every key and six forms in every plural message', async () => {
    const parts = await Promise.all(catalogs.map((c) => c.load.ar()));
    const ar = Object.assign({}, ...parts.map((p) => p.default));
    expect([...flatten(ar).keys()]).toEqual([...flatten(en).keys()]);
    expect(pluralFormIssues(en, ar, 'ar')).toEqual([]);
  });
});
