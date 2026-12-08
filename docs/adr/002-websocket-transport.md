# ADR-002: WebSocket via Socket.IO for real-time

- Status: Accepted
- Date: 2026-12-01

## Context

Chat, gifts, the leaderboard, viewer counts and moderation all push updates to every viewer of a stream within 1 s (FR-CHAT-02, FR-GIFT-07, FR-MOD-02). Viewers also send frequent small events. The UI must show when the connection drops and recover without duplicates (FR-CHAT-06).

| Option                         | For                                                                                              | Against                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Server-Sent Events + REST POST | Plain HTTP, simple to proxy                                                                      | One-way: every send is a separate request; no rooms; reconnect replay is ours to build |
| Raw WebSocket (`ws`)           | Small, standard                                                                                  | Rooms, acks, reconnection with backoff and auth on reconnect are all ours to build     |
| **Socket.IO**                  | Rooms, acknowledgements, automatic reconnection with backoff, first-class NestJS gateway support | Its own protocol on top of WebSocket; the client library is ~40 kB gzipped             |

## Decision

Use Socket.IO, WebSocket transport only. One server, with one gateway per feature module (`StreamsGateway`, `ChatGateway`, `GiftsGateway`, `ModerationGateway`).

- **Auth.** The JWT goes in the handshake `auth` field. The custom adapter (`RealtimeIoAdapter`) verifies it in a server middleware, so an unauthenticated socket never connects (FR-AUTH-02), and puts each socket into a per-user room `user:<id>`, which reaches every tab of that user.
- **Rooms.** One room per stream, `stream:<id>`. Chat and gift events are accepted only from sockets in that room (`StreamMemberGuard`).
- **Joining without gaps.** `stream:join` returns an acknowledgement, awaited with a 5 s timeout so a silent server ends in "Try again" rather than an endless spinner. The client loads history over REST only after the ack, so anything sent after that point reaches the socket live. History then **replaces** the local timeline, and live events that arrived while it loaded (new items, deletions) are applied on top. Merging instead would keep a message a moderator deleted while the client was offline, because its `chat:deleted` never arrived. After a reconnect the client repeats join and history load, then replays pending gifts (ADR-003).
- **One gateway shape.** `@RealtimeGateway()` applies the validation pipe (the same `class-validator` rules as REST, NFR-SEC-01) and `WsExceptionFilter`. Handlers only validate, delegate and broadcast.
- **Errors.** The filter turns any error into `{ code, message, clientId? }`: in the ack for events that have one, otherwise as an `error` event carrying the `clientId` of the optimistic action, so the client rolls back exactly that item (FR-CHAT-04, FR-GIFT-04).

## Consequences

- **Single instance.** Rate limits and presence live in API memory, which is correct for the one instance the spec assumes. More instances would need the Socket.IO Redis adapter for broadcasts and a shared store for both.
- **Proxy configuration.** The nginx config forwards `/socket.io/` with the `Upgrade` headers.
- **Typed events.** Event names and payloads are typed once in `packages/contracts` and used by both sides.
