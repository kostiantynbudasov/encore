# ADR-001: Monorepo structure and layer boundaries

- Status: Accepted
- Date: 2026-12-01

## Context

Encore has three deployable apps (Web, Admin, API) that share business rules, the shape of every REST payload and WebSocket event, and a good part of the browser logic. The spec requires the rules to be testable without a framework or a database and the contracts to be defined once (NFR-ARCH-01, NFR-ARCH-02). It is a one-person project, so tooling must stay small.

## Decision

One pnpm workspace. Dependencies point inwards only, and a lint rule per package enforces it:

```
apps/web, apps/admin ──► packages/client ──► packages/contracts ──► packages/domain
         └────────────► packages/ui ───────────────┘                    ▲
                    client, ui ──► packages/i18n                         │
apps/api ──────────────────────────────► packages/contracts ────────────┘
```

| Package              | Holds                                                                                           | May import                    |
| -------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------- |
| `packages/domain`    | Entities, the gift catalog, policies, error codes, ports and use cases. No runtime dependencies | nothing                       |
| `packages/contracts` | Wire types only: DTOs, socket events, the error body                                            | domain (types)                |
| `packages/i18n`      | Locales, text direction, plural rule, date formats, lazy catalogs (ADR-005)                     | nothing from `@encore/*`      |
| `packages/ui`        | Vue components with Storybook stories; knows no router, store or socket                         | domain, contracts, i18n       |
| `packages/client`    | Browser logic shared by both apps: HTTP, session, auth guard, socket, the stream room           | domain, contracts, i18n       |
| `apps/web`, `admin`  | Pages and the features only one app has (gifts, moderation, the transaction feed)               | client, ui, contracts, domain |
| `apps/api`           | NestJS: transport, use-case wiring, adapters                                                    | domain, contracts             |

### Inside the API

Every feature is a Nest module (`auth`, `streams`, `chat`, `gifts`, `moderation`) with the same shape:

- **Transport**: a controller for REST and a gateway for socket events. Both validate input with DTOs and stay thin.
- **Commands** go through domain use cases. The feature service passes the ports in; the use case owns every rule (who may act, bans, offline streams, rate limits, prices).
- **Queries** (lists, history, the leaderboard, the transaction feed) are read-only. They read with Prisma directly and return DTOs: a repository method per screen would add a layer without a rule to protect.
- **`infrastructure/`** implements every port: Prisma repositories, the gift ledger, the in-memory rate limiters, the access-code check and the clock. Feature modules depend on injection tokens, never on these classes.
- **`realtime/`** holds what all gateways share: the Socket.IO adapter (CORS, handshake auth, per-user rooms), the socket error filter and the "joined the stream" guard.

### How packages are consumed

`domain` and `contracts` export a custom `@encore/source` condition that points at `src/*.ts`, plus a built `dist/`. Vite, Vitest and `vue-tsc` resolve the source condition, so frontend work needs no rebuild. The API is compiled by `tsc` (ESM, NodeNext) and reads `dist/`, so `pnpm build:packages` runs before its typecheck, tests and build; every script does this. `client` and `ui` are only used by Vite apps, so they export source only.

No Turborepo or Nx: with this many packages, `pnpm -r` in topological order is fast enough and has nothing to configure.

## Consequences

- Business rules are unit-tested in milliseconds with in-memory adapters (`packages/domain/src/testing`).
- Swapping Prisma, or NestJS, does not touch the rules. Only adapters change.
- Atomicity cannot live in the domain alone. The `GiftLedger` port states the contract ("check and debit as one step, never below zero"), and the Prisma adapter honours it (ADR-003).
- A new feature in the API follows one recipe: DTOs, a use case if it changes state, a service, a controller or gateway.
