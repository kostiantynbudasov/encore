# ADR-003: Optimistic updates, atomic debit and one error format

- Status: Accepted
- Date: 2026-12-01

## Context

Sending a gift must feel instant (FR-GIFT-02), yet the server decides whether it goes through: the balance may be too low, the user may be rate-limited or banned. Two gifts can be in flight at once, and the same user may have several tabs open. The balance must never go negative, even under concurrent requests (NFR-DATA-01). Chat messages have the same "show now, confirm later" shape (FR-CHAT-02).

## Decision

### 1. Every optimistic action carries a `clientId`

The client creates a UUID per action and sends it with `chat:send` and `gift:send`. The server echoes it on success (`chat:message`, `gift:sent`) and on failure (`error`). Nothing is matched by text, time or order.

On the client, `createPendingActions` keeps a rollback per `clientId` and owns the page's only `error` listener: a rejection runs exactly that rollback and then shows the reason.

When the connection drops, the answers to pending actions may be lost. The client cannot tell "the server never got it" from "the server did it, the answer got lost", so the two kinds of action are handled differently:

- **Messages** are rolled back at once. After the reconnect, history shows the ones that went through. The worst case is that the user retypes a message that was in fact posted: a visible, harmless duplicate.
- **Gifts** spend money, so a lost answer must not turn into a second charge when the user clicks again. They stay pending and are **replayed with the same `clientId`** once the stream is rejoined. The server makes that safe (FR-GIFT-08): a unique index on `(from_user_id, client_id)` lets one copy commit; a concurrent copy's insert fails, its debit rolls back with it, and it answers with the stored gift. A replay is checked before the rate limit, because the gift already went through, and only the sender hears it again.

### 2. The balance shown is derived, never patched

`displayed = last server balance − sum of prices of gifts still in flight`

- On send: add the gift to the in-flight map, so `displayed` drops at once.
- On `gift:sent` (mine): remove it from the map and subtract its price from the confirmed balance.
- On `balance:updated`: replace the confirmed balance with the server value. This event goes to a per-user room, so every tab of that user agrees.
- On `error` with that `clientId`: remove it from the map, so `displayed` restores exactly that price.
- On disconnect: keep in-flight gifts (they are replayed). On reconnect: re-read the balance from `/me`, but only once nothing is in flight, so the read cannot race a gift; a read that started before a newer `balance:updated` is ignored.

Patching the number directly ("−50 now, +50 on error") breaks once two gifts overlap: a server update for the first would wipe the optimistic deduction of the second. Deriving it from two sources of truth does not.

### 3. Atomic debit is one conditional UPDATE

```sql
UPDATE users SET balance = balance - $amount
WHERE id = $id AND balance >= $amount
RETURNING balance
```

The UPDATE and the `gift_transactions` insert run in one database transaction. PostgreSQL row-locks the user. A concurrent UPDATE waits, then re-checks `balance >= amount` against the committed value, so two requests can never spend the same coins. This holds at the default READ COMMITTED level, with no `SELECT … FOR UPDATE` and no retries. A `CHECK (balance >= 0)` constraint is a second line of defence.

The domain owns the rule. The `GiftLedger` port says "check and debit as one step, never below zero". The Prisma adapter owns how. The integration test sends 10 concurrent 50-coin gifts on a 100-coin balance and expects exactly 2 successes. A naive read-then-write version fails that test: all 10 "succeed" because of lost updates.

### 4. One error format everywhere

Domain use cases throw `DomainError(code, message)`. Adapters map it:

- REST → HTTP status + `{ code, message, details?, requestId }`
- WebSocket → `error` event `{ code, message, clientId? }`

The UI maps each `code` to fixed human-readable text (FR-ERR-02). Only `VALIDATION_ERROR` messages are shown as the server wrote them, because they describe the user's input.

## Consequences

- Idempotency costs one nullable column and a unique index, and turns a retry into a safe operation. Chat messages could get the same treatment; it was left out because a duplicate message costs nothing.
- Rollback is precise and easy to test without a browser (`packages/client/src/stream/chat.test.ts`, `apps/web/src/stream/gifts.test.ts`).
- The client needs both `gift:sent` and `balance:updated`. Their order is fixed in `GiftsGateway`: confirm first, then settle.
- Messages and gifts share one feed, live and in history (`GET /streams/:id/chat`), so a reload shows the same timeline.
