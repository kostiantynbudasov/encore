/** CLDR's order of plural categories. Message forms are written in this order. */
const CATEGORY_ORDER: readonly Intl.LDMLPluralRule[] = [
  'zero',
  'one',
  'two',
  'few',
  'many',
  'other',
];

/**
 * A vue-i18n plural rule backed by `Intl.PluralRules` (ADR-005).
 *
 * vue-i18n's built-in rule knows the English shape (`one | other`). Arabic has all six
 * categories: 0 → zero, 1 → one, 2 → two, 3–10 → few, 11–99 → many, 100 → other. A message
 * lists one form per category the language uses, in CLDR order, so the rule only has to map
 * a number to its category's position. A message written with fewer forms falls back to its
 * last form.
 */
export function intlPluralRule(locale: string): (choice: number, choicesLength: number) => number {
  const rules = new Intl.PluralRules(locale);
  const categories = CATEGORY_ORDER.filter((c) =>
    rules.resolvedOptions().pluralCategories.includes(c),
  );
  return (choice, choicesLength) => {
    const index = categories.indexOf(rules.select(Math.abs(choice)));
    return Math.min(index, choicesLength - 1);
  };
}
