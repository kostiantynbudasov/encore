# Encore — notes for agents

Live-stream chat and gifts: Vue 3 + NestJS TypeScript monorepo (pnpm). Read [`docs/agents/REGULATION.md`](docs/agents/REGULATION.md) first; it is binding. Feature work goes through `/feature-pipeline`.

## Commands

| Goal               | Command                                                                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Everything CI runs | `pnpm verify` (needs `docker compose up -d postgres` and Playwright Chromium)                                                                                          |
| Fast loop          | `pnpm lint`, `pnpm typecheck`, `pnpm --filter <pkg> test`                                                                                                              |
| Run locally        | `docker compose up -d postgres`, then `pnpm --filter @encore/api db:migrate && pnpm --filter @encore/api db:seed`, then `pnpm dev` (Web :5173, Admin :5174, API :3000) |
| Chat load test     | `pnpm build && pnpm perf` (ADR-006)                                                                                                                                    |

Moderator sign-in: nickname `moderator`, code `MODERATOR_ACCESS_CODE` from `.env` (local only). Viewers sign in with any nickname.

## Where things are

[`docs/agents/FEATURE_MAP.md`](docs/agents/FEATURE_MAP.md): every screen and control, from the user's side. [`docs/SPEC.md`](docs/SPEC.md): requirements with IDs. `docs/adr/`: decisions.

## Architecture: rules, not a slogan

"Clean Architecture" here means these checkable rules, and nothing more:

1. **Dependencies point inwards.** `domain ← contracts ← client/ui ← apps`; `i18n` sits under `client` and `ui`. Enforced by ESLint per package (ADR-001).
2. **State-changing business rules live in `packages/domain`**, framework-free, behind ports. Money and consistency rules also get a real-database test (ADR-003).
3. **Reads may skip the domain.** Lists and history query Prisma directly. Do not add a repository or use case without a rule to protect.
4. **Frontend logic lives in plain factories** (`createChat`, `createFeed`, `createGifts`) that are testable without mounting. Components stay thin.

An extra layer, abstraction or pattern needs a reason a reviewer can check. Over-engineering fails review as readily as a shortcut.

## Conventions that tests and lint enforce

- Tests carry requirement IDs: `it('[FR-GIFT-04] …')`. A new behaviour gets an ID in `SPEC.md`.
- Every visible string goes through i18n catalogs: `ui.*`, `common.*`, `web.*`, `admin.*`. English is the source. `ar.ts` must type-check, and plural messages need 6 forms. Shared logic returns `UserMessage`, not text (ADR-005).
- CSS uses logical properties only, and user text sits in `<bdi>` or `dir="auto"`.
- Feed lines are immutable, and live events are applied once per frame (ADR-006).
- Optimistic actions carry a `clientId`. Gifts are idempotent per `clientId` (ADR-003).

## Never without a human (one-way doors)

Commit, push, merge or publish. Delete files (nothing is committed yet). Reset or drop a database or volume. Edit an applied migration. Send messages. Change money, auth or contract behaviour without flagging it for sign-off. Weaken, skip or delete a test, or add an escape hatch. The hooks in `.claude/settings.json` stop the actions; if one stops you, report it — never work around it.
