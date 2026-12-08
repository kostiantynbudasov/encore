# Encore — Technical Specification

|         |                 |
| ------- | --------------- |
| Version | 1.0             |
| Date    | 2026-12-01      |
| Status  | MVP implemented |

This document is the contract for the MVP. Every requirement has an ID. Tests that verify a requirement carry its ID in the test name, for example `it('[FR-GIFT-04] rolls back when balance is insufficient')`, so `grep -rn "FR-GIFT-04"` finds the code that proves it. Section 8 maps every requirement to its tests and to a manual check.

Key words: **MUST** is required for the MVP to be accepted; **SHOULD** is expected but may be dropped with a note in the README.

---

## 1. Goal

Encore is a live-stream companion app. Viewers open a stream (the video itself is out of scope, so the page shows a stand-in stage), chat in real time and send the streamer virtual gifts paid from an in-app coin balance. A moderator uses a separate Admin app to moderate the chat and audit gift transactions.

The project demonstrates: Vue 3 (Composition API) and NestJS in one TypeScript monorepo, real-time UX with optimistic updates, consistent money-like operations, Clean Architecture boundaries, and a production-grade quality setup (tests, Storybook, CI, Docker).

## 2. Scope

**In scope (MVP)**

- Web app for viewers: sign-in, stream page, chat, gifts, leaderboard.
- Admin app for moderators: stream list, chat moderation, transaction feed.
- API: REST + WebSocket, PostgreSQL storage, seed data.
- Tests, Storybook for the UI kit, CI, one-command local run.

**Out of scope**

- Real video, real payments, password registration, email.
- Mobile layouts beyond basic responsiveness (the app MUST be usable at 375 px wide).
- Roles other than viewer and moderator.
- Horizontal scaling of the API (a single instance is assumed; see ADR-002).

## 3. Roles

| Role      | Can do                                                                                             |
| --------- | -------------------------------------------------------------------------------------------------- |
| Viewer    | Sign in with a nickname, join a stream, chat, send gifts, see the leaderboard                      |
| Moderator | Everything a viewer can, plus use the Admin app: delete messages, ban viewers, browse transactions |

## 4. Domain rules and constants

| Constant             | Value                                                     |
| -------------------- | --------------------------------------------------------- |
| Starting balance     | 1,000 coins                                               |
| Nickname             | 3–20 characters, `[A-Za-z0-9_]`, unique, case-insensitive |
| Chat message         | 1–300 characters after trimming                           |
| Chat history on join | last 50 non-deleted messages                              |
| Chat rate limit      | max 5 messages per 10 s per user                          |
| Gift rate limit      | max 1 gift per 1 s per user                               |
| Ban duration         | 1–1,440 minutes                                           |
| Leaderboard size     | top 5 per stream                                          |
| Seeded transactions  | 10,000                                                    |

**Gift catalog** (a constant in `packages/domain`, not a database table):

| id       | Name   | Price (coins) |
| -------- | ------ | ------------- |
| `rose`   | Rose   | 10            |
| `clap`   | Clap   | 25            |
| `star`   | Star   | 50            |
| `cake`   | Cake   | 100           |
| `rocket` | Rocket | 250           |
| `crown`  | Crown  | 500           |

## 5. Functional requirements

Acceptance criteria use _Given / When / Then_.

### 5.1 Authentication

**FR-AUTH-01 — Sign in by nickname (MUST)**
Given a valid nickname that is not taken, when the user signs in on Web, then an account is created with a balance of 1,000 coins and the user lands on the stream list. Given a nickname that already exists, the user signs in to that account. An invalid nickname shows a validation message and does not call the API.

**FR-AUTH-02 — Session token (MUST)**
On sign-in the API returns a signed token (JWT). The client stores it in `localStorage` and sends it on every REST request and on the WebSocket handshake. Requests without a valid token get `401 UNAUTHORIZED`; a WebSocket handshake without one is rejected.

**FR-AUTH-03 — Moderator sign-in (MUST)**
Moderator accounts are created by the seed. The Admin app asks for a nickname and the access code from the `MODERATOR_ACCESS_CODE` environment variable. A non-moderator, or a wrong code, gets `403 FORBIDDEN`. Admin routes and moderation events are protected by a role guard.

**FR-AUTH-04 — Sign out (MUST)**
Signing out removes the token and returns the user to the sign-in screen.

> Demo limitation: there are no passwords for viewers. This is intentional and stated in the README.

### 5.2 Streams

**FR-STREAM-01 — Stream list (MUST)**
The Web and Admin apps show all streams with title, streamer name and a live or offline badge. Live streams come first.

**FR-STREAM-02 — Stream page (MUST)**
The page shows the stage with the live or offline state, the stream title, the live viewer count, the chat and the gift panel. The chat sits to the right on screens ≥ 1024 px wide and below the player on narrower screens.

**FR-STREAM-03 — Viewer count (MUST)**
The count shows unique signed-in viewers connected to the stream. Several tabs of the same user count once; moderators watching from Admin are not counted. It updates for everyone within 1 s of a join or leave.

**FR-STREAM-04 — Offline streams (MUST)**
An offline stream can be opened and its chat history read, but chat messages and gifts are rejected with `STREAM_OFFLINE`. The Web app disables the chat input and the gift panel and says the stream is offline.

### 5.3 Chat

**FR-CHAT-01 — History on join (MUST)**
On joining, the user sees the last 50 feed items, oldest at the top. The feed holds non-deleted messages and gifts in one timeline, so a reload shows gifts too.

**FR-CHAT-02 — Send and receive in real time (MUST)**
A message sent by one user appears for every user in the stream within 1 s, without a page reload. The sender sees their message immediately (optimistic, marked as pending) and it becomes confirmed when the server echoes it back by `clientId`.

**FR-CHAT-03 — Validation (MUST)**
Empty or whitespace-only messages cannot be sent. Messages over 300 characters are blocked in the UI and rejected by the API with `VALIDATION_ERROR`.

**FR-CHAT-04 — Rate limit (MUST)**
The 6th message within 10 s is rejected with `RATE_LIMITED`. The optimistic message is removed and a toast explains the limit.

**FR-CHAT-05 — Auto-scroll (MUST)**
New messages scroll the chat to the bottom while the user is at the bottom. When the user has scrolled up, auto-scroll pauses and a "New messages" button appears; clicking it scrolls to the bottom and resumes auto-scroll.

**FR-CHAT-06 — Reconnect (MUST)**
When the connection drops, the UI shows a "Reconnecting…" banner and disables sending. Optimistic messages that got no answer are removed, because their answers may be lost; optimistic gifts stay pending and are sent again after the rejoin (FR-GIFT-08). After reconnecting, the client rejoins the stream, reloads history and the balance, and hides the banner. History replaces the local timeline (plus anything that arrived live while it loaded), so a message deleted while the client was offline does not come back, and nothing is duplicated. If the server does not acknowledge the join within 5 s, the chat shows an error with "Try again".

**FR-CHAT-07 — Unread count (SHOULD)**
While the user is scrolled up, the "New messages" button shows how many feed lines arrived since they left the bottom, for example "3 new messages ↓", with the language's plural form. Messages and gifts both count. Lines sent from this tab, pending or confirmed, do not; lines the same user sends from another tab or device do. A counted line that a moderator deletes stops counting, so the count drops; a counted line pushed out of the full 200-line feed still counts. Scrolling to the bottom or clicking the button resets the count to 0 and hides the button (ADR-007).

**FR-CHAT-08 — Announced politely (SHOULD)**
Screen readers hear the unread count through a polite live region (`aria-live="polite"`), at most once every 3 seconds, not once per message. The button's accessible name stays "New messages" whatever the count, so a focused button is not re-read on every line. The first change is announced at once, and later changes within the interval are announced together at its end, with the latest count (ADR-007).

### 5.4 Gifts

**FR-GIFT-01 — Gift panel (MUST)**
The panel shows the six gifts from the catalog with name and price, and the user's current balance. Gifts the user cannot afford are visibly disabled. The panel is fully usable with the keyboard.

**FR-GIFT-02 — Send a gift optimistically (MUST)**
When the user sends a gift, the balance decreases and the gift animation appears in the chat immediately, before the server responds.

**FR-GIFT-03 — Server confirmation (MUST)**
On success the server broadcasts `gift:sent` to the stream and `balance:updated` to the sender. The server balance is the source of truth: the client replaces its optimistic balance with it.

**FR-GIFT-04 — Rollback on rejection (MUST)**
If the server rejects the gift (`INSUFFICIENT_FUNDS`, `RATE_LIMITED`, `BANNED`, `STREAM_OFFLINE`), the client restores the previous balance, removes the optimistic gift from the chat and shows a toast with the reason. The rejection is matched by `clientId`.

**FR-GIFT-05 — Atomic debit (MUST)**
Checking the balance, debiting it and recording the transaction happen in one database transaction. The balance can never become negative, even under concurrent requests (see NFR-DATA-01).

**FR-GIFT-06 — Rate limit (MUST)**
A second gift from the same user within 1 s is rejected with `RATE_LIMITED`.

**FR-GIFT-07 — Leaderboard (MUST)**
Each stream shows the top 5 senders by total coins sent to that stream. Ties are ordered by nickname, ascending. The leaderboard updates for everyone within 1 s of a gift.

**FR-GIFT-08 — Idempotent gifts (MUST)**
A gift is recorded at most once per sender and `clientId`, also when the same request arrives several times at once. A repeat returns the first result to the sender only, does not debit again and is not rate limited. This lets the client resend a gift whose answer was lost in a disconnect, without risking a double charge.

### 5.5 Moderation (Admin)

**FR-MOD-01 — Open a stream in Admin (MUST)**
The moderator sees the live chat of a selected stream with moderation actions on each message.

**FR-MOD-02 — Delete a message (MUST)**
When a moderator deletes a message, it disappears for every connected viewer within 1 s and is excluded from history (soft delete via `deletedAt`).

**FR-MOD-03 — Ban a user (MUST)**
The moderator bans a user for 1–1,440 minutes. Within 1 s the banned user's chat input and gift panel are disabled with a message showing when the ban ends. The API rejects chat and gift events from a banned user with `BANNED`. The ban lifts automatically when it expires. Moderators cannot ban themselves or other moderators.

**FR-MOD-04 — Transaction feed (MUST)**
Admin shows a table of gift transactions (time, stream, sender, gift, amount), newest first. It can be filtered by stream and by sender nickname. It loads pages from the API as the user scrolls, using a cursor, and uses a virtual list (see NFR-PERF-01).

### 5.6 Errors

**FR-ERR-01 — Uniform error format (MUST)**
REST errors have the shape `{ code, message, details?, requestId }` with a matching HTTP status. WebSocket errors are sent as an `error` event `{ code, message, clientId? }`. Codes: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `STREAM_OFFLINE`, `INSUFFICIENT_FUNDS`, `RATE_LIMITED`, `BANNED`, `INTERNAL`.

**FR-ERR-02 — User-facing errors (MUST)**
Every error code has a human-readable message in the UI. No raw stack traces or codes are shown to users.

**FR-ERR-03 — UI states (MUST)**
Every data view has loading, empty and error states.

## 6. Non-functional requirements

**NFR-DATA-01 — Concurrency safety (MUST)**
Given a user with 100 coins, when 10 requests to send a 50-coin gift arrive at the same time, then exactly 2 succeed, 8 fail with `INSUFFICIENT_FUNDS`, the final balance is 0 and exactly 2 transactions are stored. Verified by an integration test against a real PostgreSQL.

**NFR-PERF-01 — Large lists (MUST)**
The Admin transaction feed scrolls through all 10,000 seeded rows without visible jank, and the DOM never holds more than 100 row elements at once.

**NFR-PERF-02 — Real-time latency (SHOULD)**
On a local setup, chat messages, gifts and moderation actions reach other clients in under 300 ms.

**NFR-PERF-03 — Chat under load (MUST)**
On the production build with the CPU slowed 6×, a chat storm of 800 events per second keeps the stream page at p95 frame time under 50 ms and p95 input queue delay under 50 ms, with no task over 200 ms. The chat applies live events at most once per frame. Checked by `pnpm perf` (ADR-006).

**NFR-ARCH-01 — Layer boundaries (MUST)**
`packages/domain` has no runtime dependencies and does not import Vue, NestJS, Prisma or Socket.IO. Every business rule that changes state is a use case (`signInViewer`, `signInModerator`, `postMessage`, `sendGift`, `deleteMessage`, `banUser`) that depends only on ports the API implements. Lint rules keep every package to the layers beneath it (ADR-001).

**NFR-ARCH-02 — Shared contracts (MUST)**
REST payloads and WebSocket event names and payloads are defined once as types in `packages/contracts` and used by Web, Admin and API.

**NFR-SEC-01 — Input validation (MUST)**
Every REST body, query and WebSocket payload is validated on the server with DTOs (`class-validator`). Unknown fields are stripped.

**NFR-SEC-02 — Authorisation (MUST)**
Moderation endpoints and events are rejected for non-moderators, even when called directly, bypassing the UI.

**NFR-A11Y-01 — Accessibility (MUST)**
Components in `packages/ui` pass the Storybook accessibility addon with no violations. CI runs axe against every story; colour contrast is checked in the Storybook a11y panel, because it needs a real browser layout. Interactive elements are reachable and usable by keyboard and have visible focus.

**NFR-I18N-01 — Languages (MUST)**
Web and Admin are available in English and Arabic. The language can be switched from the header at any time without a reload and is remembered; on the first visit it follows the browser's languages. Every visible string, `aria-label` and number or date follows the chosen language. A missing translation fails the build or the tests (ADR-005).

**NFR-I18N-02 — Right-to-left and plurals (MUST)**
In Arabic the document is `dir="rtl"` and the layout mirrors through CSS logical properties only. Physical left/right properties are rejected by `pnpm lint`. Counts use the language's plural rules (six forms in Arabic). Nicknames, messages and titles keep their own direction inside text of the other direction.

**NFR-I18N-03 — Translatable errors (MUST)**
Error codes and validation rules, not server text, decide what the user reads. A validation error carries `details.rule` and its limits so the client can translate it.

**NFR-DOC-02 — The feature map matches the apps (MUST)**
Every literal locator in `docs/agents/FEATURE_MAP.md` (`role "Name"`, with X or N standing for any text, and `data-testid=…`) is found in the running apps in the state the map describes. Agents build their tests and checks from the map, so a stale entry is a defect.

**NFR-QA-01 — Type safety (MUST)**
TypeScript `strict` everywhere. `any` is banned in source code by a lint rule.

**NFR-QA-02 — Tests (MUST)**

- Unit tests for every use case in `packages/domain`.
- Component and store tests for Web and Admin.
- API integration tests for REST endpoints and the gift transaction.
- End-to-end tests (Playwright) covering the reviewer walkthrough in section 9.

**NFR-OPS-01 — One-command run (MUST)**
`docker compose up --build` on a clean machine starts PostgreSQL, applies migrations, seeds data, and serves the API on `:3000`, Web on `:8080` and Admin on `:8081`. No other setup is needed beyond copying `.env.example` to `.env`.

**NFR-OPS-02 — Verification command (MUST)**
`pnpm verify` runs lint, typecheck, unit and integration tests, build and e2e tests. CI runs the same command.

**NFR-OPS-03 — Request correlation (MUST)**
Every API request gets a `requestId` (or keeps a valid incoming `X-Request-Id`). It is returned in the response header and in every error body, and unexpected errors are logged with it, so a report from a user leads to the log line.

**NFR-DOC-01 — Documentation (MUST)**
The README covers: what the app is, how to run and verify it, an architecture diagram, links to this spec and to the ADRs, and a section "How I built this with AI". At least four ADRs are kept in `docs/adr/`.

## 7. Interfaces

### 7.1 REST (prefix `/api`)

| Method | Path                                           | Role      | Purpose                             | Req.         |
| ------ | ---------------------------------------------- | --------- | ----------------------------------- | ------------ |
| POST   | `/auth/login`                                  | —         | Viewer sign-in by nickname          | FR-AUTH-01   |
| POST   | `/auth/moderator-login`                        | —         | Moderator sign-in with access code  | FR-AUTH-03   |
| GET    | `/me`                                          | viewer    | Profile, balance, ban state         | FR-AUTH-02   |
| GET    | `/streams`                                     | viewer    | Stream list                         | FR-STREAM-01 |
| GET    | `/streams/:id`                                 | viewer    | One stream                          | FR-STREAM-02 |
| GET    | `/streams/:id/chat`                            | viewer    | Last 50 feed items                  | FR-CHAT-01   |
| GET    | `/streams/:id/leaderboard`                     | viewer    | Top 5                               | FR-GIFT-07   |
| GET    | `/transactions?streamId&nickname&cursor&limit` | moderator | Transaction feed, cursor pagination | FR-MOD-04    |
| GET    | `/health`                                      | —         | Liveness check                      | NFR-OPS-01   |

### 7.2 WebSocket events (Socket.IO)

| Event                          | Direction                                     | Payload                                                    | Req.         |
| ------------------------------ | --------------------------------------------- | ---------------------------------------------------------- | ------------ |
| `stream:join` / `stream:leave` | client → server                               | `{ streamId }`; join replies with an ack `{ ok, viewers }` | FR-STREAM-03 |
| `viewers:count`                | server → room                                 | `{ streamId, count }`                                      | FR-STREAM-03 |
| `chat:send`                    | client → server                               | `{ streamId, text, clientId }`                             | FR-CHAT-02   |
| `chat:message`                 | server → room                                 | `Message & { clientId? }`                                  | FR-CHAT-02   |
| `gift:send`                    | client → server                               | `{ streamId, giftId, clientId }`                           | FR-GIFT-02   |
| `gift:sent`                    | server → room                                 | `GiftTransaction & { nickname, clientId? }`                | FR-GIFT-03   |
| `balance:updated`              | server → sender                               | `{ balance }`                                              | FR-GIFT-03   |
| `leaderboard:updated`          | server → room                                 | top 5                                                      | FR-GIFT-07   |
| `mod:delete`                   | moderator → server                            | `{ messageId }`                                            | FR-MOD-02    |
| `mod:ban`                      | moderator → server                            | `{ userId, minutes }`                                      | FR-MOD-03    |
| `chat:deleted`                 | server → room                                 | `{ streamId, messageId }`                                  | FR-MOD-02    |
| `user:banned`                  | server → banned user's tabs and the moderator | `{ userId, bannedUntil }`                                  | FR-MOD-03    |
| `error`                        | server → client                               | `{ code, message, clientId? }`                             | FR-ERR-01    |

### 7.3 Data model

| Entity          | Fields                                                                        |
| --------------- | ----------------------------------------------------------------------------- |
| User            | id, nickname, role (`viewer` / `moderator`), balance, bannedUntil?, createdAt |
| Stream          | id, title, streamerName, isLive                                               |
| Message         | id, streamId, userId, text, createdAt, deletedAt?                             |
| GiftTransaction | id, streamId, fromUserId, giftId, amount, clientId?, createdAt                |

## 8. Traceability matrix

Every row lists the tests that prove it. Paths are relative to the repository root.

| Requirement             | Automated tests                                                                                                                                                                                                    | Manual check                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| FR-AUTH-01..04          | `packages/domain` `sign-in.test.ts`; `apps/api/test/auth.int.test.ts`; `packages/client/src/session.test.ts`; both apps' `LoginView.test.ts`; `e2e/tests/chat.spec.ts`                                             | Sign in as `alice`, reload: still signed in                                                        |
| FR-STREAM-01..04        | `packages/ui` `components.test.ts`; `packages/domain` `post-message.test.ts`, `send-gift.test.ts`; `apps/api/test/chat.int.test.ts`; `apps/api/src/streams/presence.registry.test.ts`; `e2e/tests/chat.spec.ts`    | Open the offline stream: chat and gifts are locked                                                 |
| FR-CHAT-01..04, 06      | `packages/domain` `post-message.test.ts`; `apps/api/test/chat.int.test.ts`; `apps/api/src/infrastructure/sliding-window-rate-limiter.test.ts`; `packages/client/src/stream/chat.test.ts`; `e2e/tests/chat.spec.ts` | Stop the API container and start it again                                                          |
| FR-CHAT-05              | `apps/web/src/stream/ChatPanel.test.ts`                                                                                                                                                                            | Scroll up, receive a message: "New messages" button                                                |
| FR-CHAT-07, 08          | `apps/web/src/stream/unread.test.ts`; `apps/web/src/stream/ChatPanel.test.ts`; `e2e/tests/chat-load.perf.ts` (scrolled up)                                                                                         | Scroll up, have another viewer send 3 messages: "3 new messages ↓"; a screen reader speaks once    |
| FR-GIFT-01..04, 06, 07  | `packages/domain` `send-gift.test.ts`; `apps/api/test/gifts.int.test.ts`; `apps/web/src/stream/gifts.test.ts`, `GiftPanel.test.ts`; `e2e/tests/gifts.spec.ts`                                                      | Double-click a gift: the second one is rolled back                                                 |
| FR-GIFT-05, NFR-DATA-01 | `apps/api/test/gifts.int.test.ts` (10 concurrent gifts)                                                                                                                                                            | —                                                                                                  |
| FR-GIFT-08              | `packages/domain` `send-gift.test.ts`; `apps/api/test/gifts.int.test.ts` (5 concurrent copies, socket replay); `apps/web/src/stream/gifts.test.ts`                                                                 | Send a gift, stop the API at once, start it again                                                  |
| FR-MOD-01..03           | `packages/domain` `ban-user.test.ts`, `delete-message.test.ts`; `apps/api/test/moderation.int.test.ts`; `packages/client/src/stream/chat.test.ts`; `e2e/tests/moderation.spec.ts`                                  | Ban a viewer in Admin: their input locks                                                           |
| FR-MOD-04, NFR-PERF-01  | `apps/api/test/moderation.int.test.ts`; `apps/admin/src/views/TransactionsView.test.ts`; `apps/admin/src/transactions/useTransactionsFeed.test.ts`; `e2e/tests/moderation.spec.ts`                                 | Scroll the feed to the end                                                                         |
| FR-ERR-01..03           | `apps/api/src/common/http-exception.filter.test.ts`; `packages/client/src/http.test.ts`; `packages/ui` `components.test.ts` (states)                                                                               | —                                                                                                  |
| NFR-PERF-03             | `e2e/tests/chat-load.perf.ts` (`pnpm perf`); `packages/client/src/stream/feed.test.ts`; `apps/web/src/stream/ChatPanel.test.ts` (full feed)                                                                        | Open a stream with `?perf`, run `__encorePerf.run({ rate: 800, durationMs: 5000 })` in the console |
| NFR-DOC-02              | `e2e/tests/feature-map.spec.ts`                                                                                                                                                                                    | —                                                                                                  |
| NFR-ARCH-01             | ESLint `no-restricted-imports` per layer (`eslint.config.js`)                                                                                                                                                      | —                                                                                                  |
| NFR-I18N-01..03         | `packages/i18n/src/i18n.test.ts`; both apps' `src/i18n/catalog.test.ts`; `packages/domain` `validation.test.ts`; `packages/client/src/http.test.ts`; `scripts/check-logical-css.mjs`; `e2e/tests/i18n.spec.ts`     | Switch the header to العربية, then reload                                                          |
| NFR-SEC-01, 02          | `apps/api/test/*.int.test.ts` (validation, guards, a viewer socket sending `mod:ban`)                                                                                                                              | Call `mod:ban` from a viewer socket: `FORBIDDEN`                                                   |
| NFR-A11Y-01             | `packages/ui/src/a11y.test.ts` (axe on every story); Storybook a11y panel                                                                                                                                          | Tab through the gift panel                                                                         |
| NFR-OPS-01..03          | CI runs `pnpm verify` and `docker compose build`; `apps/api/test/auth.int.test.ts` (request id in error bodies)                                                                                                    | `docker compose up --build` on a clean clone                                                       |

## 9. Reviewer walkthrough (about 10 minutes)

1. `cp .env.example .env && docker compose up --build`.
2. Open Web at `http://localhost:8080` in two browser profiles. Sign in as `alice` and `bob`. Both join the same stream; the viewer count shows 2.
3. Chat from both sides; messages appear instantly in the other window.
4. As `alice`, send gifts until a gift is not affordable; the balance drops immediately, the leaderboard updates in `bob`'s window, and the unaffordable gift is disabled. Reload: the gifts are still in the chat.
5. Open "Cooking ramen from scratch": it is offline, so the chat input and the gift panel are locked.
6. Open Admin at `http://localhost:8081`, sign in as the seeded moderator with the code from `.env`. Delete one of `bob`'s messages; it disappears in both Web windows.
7. Ban `bob` for 1 minute; `bob`'s input and gift panel lock with the end time, then unlock after a minute.
8. Open the transaction feed, filter by `alice`, then clear the filter and scroll to the end of 10,000 rows.
9. Switch the header to العربية: the whole page turns right-to-left, counts use Arabic plurals, and nicknames keep their direction. Reload: the language stays.
10. Stop the API (`docker compose stop api`); the Web windows show "Reconnecting…". Start it again; the chat recovers without duplicates.
11. Run `pnpm install`, `pnpm --filter @encore/e2e exec playwright install chromium` and `pnpm verify` to see the full test suite pass (needs the `postgres` service running).
