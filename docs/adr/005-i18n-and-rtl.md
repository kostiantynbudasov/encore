# ADR-005: Internationalisation and right-to-left layout

- Status: Accepted
- Date: 2026-12-08

## Context

The product grows into Arabic-speaking markets. Arabic changes three things at once: the text, the plural rules (six forms instead of two), and the direction of the whole layout. Retro-fitting this late is expensive because hard-coded strings, string concatenation and `left`/`right` CSS spread through every component. The MVP ships English and Arabic so the setup is proven, not just planned.

## Decision

### 1. A small `packages/i18n` below the UI kit and the client

It holds what every Vue package needs and nothing Encore-specific: the list of locales with their direction, a plural rule, named date formats, lazy catalog loading and `useLocaleText()`. It sits below `ui` and `client` in the layer diagram and may import no `@encore/*` package (lint rule). [vue-i18n](https://vue-i18n.intlify.dev/) (Composition API mode) does the formatting and interpolation.

### 2. Each layer owns its strings

| Catalog                      | Keys        | Holds                                             |
| ---------------------------- | ----------- | ------------------------------------------------- |
| `packages/ui/src/i18n`       | `ui.*`      | Kit components, gift names, the plural of "coin"  |
| `packages/client/src/i18n`   | `common.*`  | Error codes, validation rules, shared chat states |
| `apps/web/src/i18n`, `admin` | `web.*` ... | Screens of that app                               |

An app passes all of them to `createAppI18n`. The kit stays usable alone: Storybook and the kit's tests load only `ui.*`.

- **English is the source** and ships in the main bundle. Arabic is one lazy chunk per catalog, fetched in parallel the first time it is chosen. The app mounts only after the saved language is loaded, so an Arabic user never sees an LTR flash.
- **Translations are complete by type.** `const ar: Translation<typeof en>` fails to compile on a missing or extra key. Keys built at runtime (error codes, validation rules, gift ids) are covered with `satisfies Record<ErrorCode, string>` and similar. A test scans the code for literal keys (`t('…')`, `keypath`, `{ key: '…' }`) and checks the catalog defines them.

### 3. Plurals come from `Intl.PluralRules`

vue-i18n's built-in rule knows the English shape (`one | other`). Arabic has six CLDR categories: 0 → zero, 1 → one, 2 → two, 3–10 → few, 11–99 → many, 100+ → other. `intlPluralRule(locale)` maps a number to its category's position, and a message lists one form per category in CLDR order. A test checks every Arabic plural message has six forms. Numbers inside messages are formatted for the language (`useLocaleText().plural`).

### 4. Messages, not strings, in state

Shared logic returns a `UserMessage` (`{ key, params }`) instead of finished text: the reason a gift was not sent, a stream's load error, a socket error. Components translate it when they render, so a language switch updates what is already on screen. A parameter can itself be a message (a gift's name inside "Not enough coins for …").

Server errors carry a `code`, and validation errors also carry `details.rule` with the rule's limits (`{ rule: 'MESSAGE_TOO_LONG', max: 300 }`). The client translates by code and rule. The server's English `message` stays for logs and API users. For an unknown validation error it is shown to English users only. Other languages get a generic sentence.

### 5. Right-to-left by construction

- `<html lang dir>` follows the language. Everything else mirrors through **CSS logical properties**: `margin-inline-start`, `inset-inline-end`, `text-align: end`, `float: inline-end`. Grid and flex follow `dir` on their own. A check in `pnpm lint` fails on physical `left`/`right` properties in any `.vue` or `.css` file.
- **User content keeps its own direction.** Nicknames are wrapped in `<bdi>`, and message text and stream titles get `dir="auto"`, so `alice` inside an Arabic sentence, or an Arabic message from a Latin-named user, renders correctly.
- **Word order is never concatenated.** "Ban {name} for" uses `<i18n-t>` with a slot, so a translation can put the name anywhere.
- The language picker names each language in itself and marks it with `lang`, so screen readers pronounce it.

## Consequences

- Adding a language is one file per catalog plus one line in `LOCALES`. The compiler lists every missing string.
- Arabic strings were written by the developer and need review by a native speaker before release. The check guarantees completeness and plural forms, not wording.
- English costs nothing extra at runtime beyond vue-i18n itself. The legacy API is compiled out with `__VUE_I18N_LEGACY_API__: false`, and messages are compiled just in time without `eval`, so a strict CSP keeps working.
- Server-side texts (emails, push notifications) would need the same catalogs on the server and `Accept-Language`. There are none in the MVP.
