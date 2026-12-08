# ADR-006: The chat under load

- Status: Accepted
- Date: 2026-12-08

## Context

A popular stream's chat can deliver hundreds of messages a second. The page must stay smooth, and above all it must stay responsive: a viewer typing a message or sending a gift should not wait behind chat updates.

Vue already batches DOM updates made in one task. But the browser delivers every WebSocket frame as a separate task, so each message got its own render. On top of that, every message rebuilt and re-sorted the whole 200-line feed.

## Decision

**Measure first, on the build users get.** Then make the two cheap changes the measurement pointed to. Leave the expensive ones (virtualising the chat, batching on the server) until a measurement asks for them.

### Measurement

- **A chat storm** (`apps/web/src/perf`, loaded only with `?perf`). It delivers synthetic `chat:message` and `gift:sent` events (10% gifts) to the page's real socket listeners. Each event is a separate task posted through a `MessageChannel`, the way WebSocket frames arrive. Firing them in one loop would let Vue merge them and hide exactly the cost being measured. The tools ship as a lazy chunk, so the test runs on the production bundle.
- **Metrics that match what a user feels:**
  - frame times (fps, p95, frames over 50 ms);
  - **queue delay**: how long a task such as a keypress waits, sampled every 50 ms;
  - long tasks;
  - DOM commits on the chat list.
    Queue delay turned out to be the metric that matters. The baseline had **no long tasks at all**: thousands of small tasks starve input without any single one being long.
- **`pnpm perf`** (Playwright project `perf`). It runs the production build with the CPU slowed 6× through the DevTools protocol, a stand-in for a mid-range phone. It plays 5 s storms at 200, 400 and 800 events/s and asserts budgets at 800: p95 frame < 50 ms, p95 queue delay < 50 ms, longest task < 200 ms. Results go to `e2e/test-results/chat-load.json`. It also checks the list really holds 200 storm lines, so a broken storm cannot pass. It is not part of `pnpm verify`, because timing is noisy; in CI it reports without blocking until CI has a baseline of its own.

### A. One feed update per frame

`feed.confirm()` queues live items, and a flush applies the whole queue once before the next paint (`requestAnimationFrame`). A 250 ms timer backs it up, because background tabs pause animation frames. Each flush:

- writes the array once, so Vue renders once, however many messages arrived;
- inserts by position instead of re-sorting. Live items are almost always the newest, so that is a push; a late one gets a binary search;
- replaces a pending line with its confirmation inside the same write.

Every other change (a deletion, history, a pending line) applies the queue first, so events keep their order. A deletion can never be undone by a confirmation still in the queue. The added latency is at most one frame (~16 ms), far inside the 1 s of NFR-PERF-02.

Debouncing was rejected: in a busy chat the stream never pauses, so a debounce would never fire.

### B. Cheaper reactivity

- `items` is a `shallowRef`, and every line is frozen. Vue does not proxy a frozen object, so 200 lines cost no reactive bookkeeping, and an unchanged line keeps its identity.
- The chat list uses `v-memo="[item]"`. An unchanged line is skipped without building or diffing its virtual DOM.

Admin's moderation list does not use `v-memo`. Its action buttons are rendered by the page (aria-labels in the current language), and memoising them would freeze them on a language switch.

### A bug the storm found

Auto-scroll watched the list's length. Once the feed is full (200 lines), every new line drops the oldest, so the length stays the same, and auto-scroll and "New messages" silently stopped. It now watches the newest line. (ADR-007 later moved the watch to the array itself, because own pending lines stay last.)

## Results

Apple M3 Pro, Chromium headless, CPU slowed 6×, 5 s per rate. Two runs each; ranges show the spread.

| Events/s | Metric               | Before          | After (A + B) |
| -------- | -------------------- | --------------- | ------------- |
| 200      | fps                  | 50–52           | 60            |
|          | p95 queue delay      | 28–29 ms        | 1 ms          |
| 400      | fps                  | 17–21           | 60            |
|          | p95 frame            | 100–133 ms      | 17 ms         |
|          | p95 queue delay      | 96–312 ms       | 0.5–1.1 ms    |
| 800      | fps                  | 10              | 60            |
|          | p95 queue delay      | 1.7–2.3 s       | 2.4–2.7 ms    |
|          | 5 s storm handled in | 8.8–8.9 s       | 5.2 s         |
|          | DOM commits          | 4,000 (1/event) | ~190          |

Most of the gain is A. With B removed, 800 events/s still ran at 60 fps. B showed up only at 3,200 events/s, in a single run: longest tasks added up to 1.2 s instead of 1.9 s, and p95 queue delay was 14 ms instead of 47 ms. It is kept because it costs almost nothing.

## Consequences

- The client now keeps up with about 1,600 events/s at 60 fps under a 6× slower CPU. Beyond that, the per-event socket handling itself is the cost.
- **Next steps, when a measurement asks for them:**
  - `content-visibility: auto` on chat lines, or virtualisation, once the history kept on the page grows past 200 lines;
  - server-side batching (`chat:batch` every 100 ms), to cut per-frame overhead and network chatter;
  - a slow mode or "+N messages" in the product, because nobody reads 800 messages a second.
- The storm measures the client only. Network, Socket.IO decoding and the server are not in these numbers. Load on the API needs its own test with real sockets.
