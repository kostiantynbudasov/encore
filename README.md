# Encore

Live-stream chat and virtual gifts: a Vue 3 + NestJS TypeScript monorepo.

Viewers watch a stream, chat in real time and send the streamer gifts paid from an in-app balance. Moderators use a separate Admin app to delete messages, ban viewers and audit transactions.

**Specification:** [docs/SPEC.md](docs/SPEC.md) is the set of requirements this code is built and tested against. Every test carries a requirement ID in its name, so `grep -rn "FR-GIFT-04" apps packages e2e` finds the proof for any requirement. [§9](docs/SPEC.md#9-reviewer-walkthrough-about-10-minutes) is a 10-minute walkthrough for reviewers.

## Run it

Requirements: Docker with Compose v2.

```bash
cp .env.example .env
docker compose up --build
```

| App                | URL                              |
| ------------------ | -------------------------------- |
| Web (viewers)      | http://localhost:8080            |
| Admin (moderators) | http://localhost:8081            |
| API                | http://localhost:3000/api/health |

On first start, the API applies migrations and seeds 3 streams (one of them offline), 1 moderator, 40 viewers and 10,000 gift transactions. Viewers sign in with any nickname. Moderators sign in to Admin as `moderator` with the `MODERATOR_ACCESS_CODE` from `.env`.

## Develop

Requirements: Node 24+ (see `.nvmrc`), pnpm 12, and PostgreSQL (the Compose `postgres` service is enough).

```bash
pnpm install
cp .env.example .env
docker compose up -d postgres
pnpm --filter @encore/api db:migrate && pnpm --filter @encore/api db:seed
pnpm dev
```

Web runs on http://localhost:5173, Admin on http://localhost:5174 and the API on http://localhost:3000. Storybook for the UI kit starts with `pnpm storybook` on http://localhost:6006.

## Verify

```bash
docker compose up -d postgres
pnpm --filter @encore/e2e exec playwright install chromium
pnpm verify
```

`pnpm perf` runs the chat load test on the production build ([ADR-006](docs/adr/006-chat-under-load.md)); run it after `pnpm build`.

`pnpm verify` is the same command CI runs. It does a formatting check, lint, typecheck, unit, component, accessibility and integration tests, the build (including Storybook), and Playwright end-to-end tests. Integration and e2e tests use their own `encore_test` and `encore_e2e` databases and never touch development data. [ADR-004](docs/adr/004-testing-strategy.md) explains the test layers.

## Architecture

```
apps/web, apps/admin ──► packages/client ──► packages/contracts ──► packages/domain
         └────────────► packages/ui                                      ▲
                    client, ui ──► packages/i18n                         │
apps/api (NestJS) ── use cases ──────────────────────────────────────────┘
   └── infrastructure: Prisma adapters, rate limiters ──► PostgreSQL
```

| Path                 | What it is                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------- |
| `packages/domain`    | Business rules: entities, gift catalog, policies, ports, use cases. Framework-free.       |
| `packages/contracts` | REST and WebSocket types shared by all apps                                               |
| `packages/client`    | Browser logic shared by Web and Admin: HTTP, session, auth guard, socket, the stream room |
| `packages/i18n`      | Locales and text direction, Arabic plural rule, date formats, lazy-loaded catalogs        |
| `packages/ui`        | UI kit: Vue components, Storybook stories, axe accessibility checks                       |
| `apps/api`           | NestJS feature modules (auth, streams, chat, gifts, moderation), Socket.IO, Prisma        |
| `apps/web`           | Viewer app (Vue 3, Pinia, Vite); `src/stream` holds chat, gifts and the stream page logic |
| `apps/admin`         | Moderator app: live moderation and a virtualized 10,000-row transaction feed              |
| `e2e`                | Playwright tests: two viewers and a moderator                                             |

Lint rules keep every package to the layers beneath it ([ADR-001](docs/adr/001-monorepo-and-layers.md)). In the API, state changes go through domain use cases and read-only screens query PostgreSQL directly.

Highlights for review:

- **Atomic debit.** One conditional `UPDATE … WHERE balance >= amount` plus a `CHECK` constraint. A test fires 10 concurrent gifts at PostgreSQL ([ADR-003](docs/adr/003-optimistic-updates-and-errors.md)).
- **Gifts are idempotent.** Each gift carries a `clientId`, and a unique index records it once. After a dropped connection the client resends a pending gift with the same id instead of guessing whether it went through, so a lost answer never turns into a double charge (FR-GIFT-08).
- **Optimistic UI without drift.** The shown balance is derived from the last server balance minus gifts in flight. Every action is matched by `clientId`, and one registry rolls back exactly the rejected one.
- **Real-time without gaps.** Join is acknowledged (with a timeout) before history loads. After a reconnect, history replaces the local timeline, so messages deleted while offline do not come back. Messages and gifts share one timeline, live and in history ([ADR-002](docs/adr/002-websocket-transport.md)).
- **English and Arabic, right-to-left.** Each layer owns its strings, and Arabic loads as a lazy chunk. Translations are complete by type, and plurals follow `Intl.PluralRules` (Arabic has six forms). The layout mirrors through CSS logical properties only, and a lint check rejects `left`/`right`. Storybook has a language switch in its toolbar ([ADR-005](docs/adr/005-i18n-and-rtl.md)).
- **A chat that keeps up.** Measured first: under a 6× slower CPU, 800 messages a second dropped the page to 10 fps, and a keypress waited about 2 s. The cause was one render per WebSocket frame plus a full re-sort per message. Live messages are now applied once per frame, and lines are frozen and memoised. Result: 60 fps and a 3 ms input delay. `pnpm perf` checks the budgets ([ADR-006](docs/adr/006-chat-under-load.md)).
- **One request id end to end.** Every API error body and response header carries a `requestId`, and server errors are logged with it.

## Decisions

- [ADR-001: Monorepo structure and layer boundaries](docs/adr/001-monorepo-and-layers.md)
- [ADR-002: WebSocket via Socket.IO for real-time](docs/adr/002-websocket-transport.md)
- [ADR-003: Optimistic updates, atomic debit and one error format](docs/adr/003-optimistic-updates-and-errors.md)
- [ADR-004: Testing strategy](docs/adr/004-testing-strategy.md)
- [ADR-005: Internationalisation and right-to-left layout](docs/adr/005-i18n-and-rtl.md)
- [ADR-006: The chat under load](docs/adr/006-chat-under-load.md)

## Deliberately left out

The project has to run locally with one command and no accounts or keys. So anything that needs an external service is left out on purpose. Each item names where it would plug in.

| Left out                        | Why                                                                     | Where it would go                                                                                                                                                       |
| ------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Error tracking (e.g. Sentry)    | Needs a project and a DSN                                               | `app.config.errorHandler` in both apps' `main.ts` and a Nest exception filter. Errors already carry a `requestId` end to end, which would become the event's tag.       |
| Real video                      | Needs an ingest and media server                                        | The stand-in stage in `StreamView.vue`. An HLS or WebRTC player would replace it; chat and gifts do not depend on it.                                                   |
| Real payments and top-ups       | Needs a payment provider                                                | A `PaymentGateway` port in `packages/domain`, next to `GiftLedger`. Coins would be credited by a webhook, idempotent by the provider's event id, the same way as gifts. |
| More than one API instance      | Needs Redis                                                             | The Socket.IO Redis adapter and a shared store behind the existing `RateLimiter` port and `PresenceRegistry` (ADR-002).                                                 |
| Real accounts and passwords     | Out of scope for the MVP: sign-in is by nickname, so anyone can use one | Behind `signInViewer` in `packages/domain`; tokens would move to an `httpOnly` cookie with refresh and revocation.                                                      |
| Native-speaker review of Arabic | Needs a translator                                                      | `*/src/i18n/ar.ts`. The checks guarantee every key and all six plural forms, not the wording.                                                                           |
| Server-side translation         | No server-rendered text (emails, push) in the MVP                       | The same catalogs on the server, chosen by `Accept-Language`. API errors already carry a code and `details.rule`, so the client translates them (ADR-005).              |

## How changes are made: an agent pipeline

Most of the code is written by AI agents (Claude Code). The process around them is what makes the result trustworthy. It is written down in [docs/agents/REGULATION.md](docs/agents/REGULATION.md) and enforced by tooling, not by good intentions.

```
criteria ──► builder ──► verify ──► user-tester ──► judge ──► report ──► human sign-off
(the human     (red test      (re-run by      (real browser,   (fresh context,  (evidence per    (commits, one-way
 confirms)      first, then    the orches-     console, state   read-only,       criterion,       doors)
                code, evidence) trator)        before/after)    rubric)          corrections)
                   ▲                                               │
                   └──────────── CHANGES (at most 2 rounds) ◄──────┘
```

| Rule                                | What enforces it                                                                                                                                                                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Done means proven                | The human confirms the acceptance criteria before work starts. The builder proves each one in `evidence.md` with a test seen red and then green, a browser observation, or a measurement. "Tests pass" is not evidence.                                            |
| 2. Use it like a real person        | The `user-tester` agent starts the apps and drives them in a browser, checking the console, failed requests and state before and after. It resolves every screen and control through the [feature map](docs/agents/FEATURE_MAP.md).                                |
| 3. The builder never grades         | The `judge` agent reviews in a fresh, read-only context against a [rubric](docs/agents/REVIEW_RUBRIC.md). It never sees the builder's reasoning.                                                                                                                   |
| 4. Guard the one-way doors          | `.claude/settings.json` and a hook make commits, pushes, deletions, database resets, edits to applied migrations and outbound messages wait for a human. The judge flags money, auth and contract changes for sign-off.                                            |
| 5. Every correction becomes a check | Each run ends with a list of what went wrong. `/make-check` turns an item into a check that is shown failing first, then registered in [CHECKS.md](docs/agents/CHECKS.md). `pnpm lint` fails on any new skipped test, disabled lint rule or suppressed type error. |

**Run a change:** `/feature-pipeline <task>` in Claude Code. Artifacts land in `.runs/<run-id>/` (git-ignored): `criteria.md`, `plan.md`, `evidence.md`, `qa-report.md`, `review.md`, `report.md`. Agent definitions live in `.claude/agents`, skills in `.claude/skills`, and the project brief for agents in [CLAUDE.md](CLAUDE.md).

### Where verification mattered

Real cases from this build. Each one is now covered by a check.

- **A mocked test hid a bug.** An early API test stubbed the Prisma service and passed, while the real server failed to start on a dependency-injection error. API tests now build the real providers.
- **Proving a test is not vacuous.** The concurrency test was run against a naive read-then-write ledger. All 10 gifts "succeeded" through lost updates, and the test failed, as it should.
- **A review found three real bugs:**
  - a message deleted while a viewer was offline came back after the reconnect;
  - a gift retried after a lost answer could charge twice;
  - joining a stream could wait forever.
    All three are fixed, with tests that failed before the fix (FR-CHAT-06, FR-GIFT-08).
- **Measuring before optimising.** A synthetic chat storm on the production build showed thousands of small tasks starving input, with no long tasks at all. It also exposed an auto-scroll bug that appeared only once the feed was full (ADR-006).
- **Guardrails held.** `prisma migrate reset` refuses to run under an AI agent. Instead of bypassing it, test setup was made non-destructive, using `migrate deploy` on dedicated test databases.
