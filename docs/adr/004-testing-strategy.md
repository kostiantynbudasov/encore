# ADR-004: Testing strategy

- Status: Accepted
- Date: 2026-12-01

## Context

Most of Encore's risk is in a few places: money-like balance updates under concurrency, real-time delivery between several clients, optimistic UI rollback, and moderation that must take effect at once. A reviewer should be able to check that every requirement in `SPEC.md` is covered, and the whole suite must run with one command locally and in CI (NFR-OPS-02).

## Decision

**A pyramid by cost, with every test named after the requirement it proves.**

| Layer             | Tool                                                                | Runs against                                   | What it owns                                                                                                                       |
| ----------------- | ------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Domain unit       | Vitest                                                              | In-memory adapters of the ports                | Business rules: sign-in, bans, offline streams, pricing, validation. No I/O                                                        |
| Client logic      | Vitest + jsdom                                                      | `FakeSocket` (`@encore/client/testing`)        | Optimistic send, rollback by `clientId`, reconnect merge, balance arithmetic                                                       |
| Components        | Vitest + Vue Test Utils                                             | jsdom                                          | Kit components' behaviour, auto-scroll, the virtual list's DOM size                                                                |
| Accessibility     | axe-core on every Storybook story                                   | jsdom                                          | NFR-A11Y-01, except colour contrast (checked in the Storybook a11y panel)                                                          |
| API integration   | Vitest + Supertest + socket.io-client                               | Real NestJS app and PostgreSQL (`encore_test`) | Guards, validation, error format, transactions, socket events between clients                                                      |
| End-to-end        | Playwright                                                          | Built apps + API + PostgreSQL (`encore_e2e`)   | The reviewer walkthrough: two viewers and a moderator in separate browser contexts                                                 |
| Repository checks | `node --test` (in `pnpm test`), ESLint rules, `scripts/check-*.mjs` | Source files, run artifacts                    | Checks born from corrections (`docs/agents/CHECKS.md`): escape hatches, logical CSS, live counts in accessible names, run evidence |
| Performance       | Playwright, CPU slowed 6× (`pnpm perf`)                             | Production build, synthetic chat storm         | NFR-PERF-03 budgets; not in `pnpm verify` because timing is noisy (ADR-006)                                                        |

Rules:

- **Requirement IDs in test names**, for example `[FR-GIFT-04]`. `grep -rn FR-GIFT-04` shows the proof, and `SPEC.md §8` maps every requirement to its tests.
- **A real database where correctness depends on it.** Atomic debit cannot be proven with mocks. The concurrency test fires 10 parallel debits at PostgreSQL. A naive read-then-write ledger fails it, which was checked by swapping one in.
- **Test databases are separate and non-destructive to set up.** Integration and e2e tests create `encore_test` / `encore_e2e` if missing and apply migrations with `migrate deploy`. Tests truncate their own tables. Development data is never touched.
- **Each rule is proven once, at the cheapest layer that can prove it.** For example, the rate-limit window is tested on the limiter; use-case tests stub the limiter and check only that a refusal becomes `RATE_LIMITED`; one integration test per limit proves the wiring.
- **Mocks only at process edges.** `fetch` and the socket are faked in client tests. Nest providers are real in API tests, because a stubbed Prisma service can hide a dependency-injection bug.
- **E2E stays small.** Six scenarios cover the cross-app flows that lower layers cannot: real browsers, real WebSockets, the virtual list with real layout. Each run uses a fresh stream and unique nicknames, so runs never depend on each other.

## Consequences

- `pnpm verify` needs PostgreSQL (`docker compose up -d postgres`) and Chromium (`pnpm --filter @encore/e2e exec playwright install chromium`). CI provides both.
- Reconnect behaviour (FR-CHAT-06) is covered by client logic tests and a manual check (stop the API container), not by e2e. Cutting a live socket from Playwright is unreliable across platforms.
- jsdom has no layout. Virtual-list tests fake element sizes, and Playwright covers the real thing.
