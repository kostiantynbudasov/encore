# ADR-007: The unread counter on "New messages"

- Status: Accepted
- Date: 2026-12-08

## Context

A viewer who scrolls up to read older lines saw only "New messages ↓". The button did not say how much they had missed. A count fixes that (FR-CHAT-07). It must survive the same chat storms as the rest of the chat (ADR-006, NFR-PERF-03). A screen reader also needs to hear the count without being flooded at hundreds of lines a second (FR-CHAT-08).

## Decision

### What counts

- Every feed line from someone else counts: messages and gifts alike. The button already appeared for both, and a gift is a line in the same timeline.
- Own lines do not count. A pending line is skipped, and so is its confirmation: it carries the `clientId` this client saw pending.
  - The same user in another tab is "someone else". That tab's lines are counted, because this client never saw them pending.
- A line counts once. The counter remembers the keys (`kind:id`) it has accounted for. After each change it keeps only the keys still on screen, so the memory stays at most 200 keys, the size of the feed.
- A counted line that a moderator deletes stops counting, so the count drops (the product decision of 2026-12-08). The counter keeps the counted lines that are still on screen, at most 200.
  - A counted line can also leave the screen because the full feed (200 lines) drops its oldest line. The user did miss that line, so it keeps counting.
  - The two cases are told apart by time. The feed is sorted, so a line pushed out is always older than the oldest line left, and a deleted line is not.
  - **Edge case:** a deleted unread line that was the **oldest line on screen** looks pushed out and keeps counting. Any deletion of the oldest line triggers this, with no full feed needed. Two common paths reach it:
    - **Spam cleanup after a storm.** A user scrolled up through a storm has only unread lines on screen. If a moderator deletes them oldest-first, each deletion hits the oldest line, and the count does not drop.
    - **After a reconnect.** History is 50 lines (`CHAT_HISTORY_SIZE`), so the timeline shrinks to about 50. With 50 or more unread lines, every line on screen is unread, and the same applies.
  - After a reconnect, history replaces the timeline (FR-CHAT-06).
    - A counted line deleted while offline that is still inside the 50-line history window is missing from it, so it stops counting.
    - A counted line deleted while offline that is older than that window looks pushed out and keeps counting. So does any counted line older than the window, deleted or not.
  - **Possible follow-up:** these edge cases exist because the counter infers deletions from the array. An explicit deletion signal from the feed would remove them, for example `removeMessage` and the history replacement reporting the keys they removed. It is not built yet: it touches `@encore/client`, and the decision of 2026-12-08 did not ask for it.

### Where the logic lives

A plain factory, `createUnreadCounter` in `apps/web/src/stream/unread.ts` (CLAUDE.md rule 4). It is Web-only for now; it moves to `@encore/client` when a second app needs it.

### Cost under load

- **At the bottom**, `seenAll(items)` only keeps a reference to the array: O(1) per frame. A busy chat that the user follows costs nothing extra.
- **Scrolled up**, each feed write (at most one per frame, ADR-006) scans up to 200 lines with set lookups. The keys of the array seen at the bottom are collected once, on the first write after the user scrolled up.

### What the component watches

`ChatPanel` now watches the feed array itself, not `items.at(-1)`. The feed writes a new frozen array at most once per frame, so the frequency is unchanged.

- `at(-1)` missed another viewer's lines whenever an own pending line was on screen. Pending lines stay last in the feed, so the newest line from others lands before them, and the last line did not change.
- Deletions now also trigger the watch. At the bottom that scrolls to the bottom, which is a no-op. Scrolled up, a deletion of a counted line lowers the count (see What counts, including its edge case).

### Announcements

- The visible button follows every change.
- A separate, visually hidden `role="status" aria-live="polite"` region holds the text for screen readers: "3 new messages", without the arrow, which a screen reader would read as "down arrow".
- That text changes at most once every 3 seconds (the user's choice in this run). The first change is announced at once; later changes in the interval wait for its end and carry the latest count.
- A reset empties the region and cancels a waiting announcement, so "0 new messages" is never spoken.

- The button's accessible name is fixed: `aria-label` "New messages" (`web.chat.unreadLabel`). Its visible text changes with every line, and some screen readers (NVDA with Chrome) re-read the name of a focused control when it changes. A fixed name keeps that path to the same 3 s throttle.
  - **Trade-off, accepted: WCAG 2.5.3 (Label in Name).** 2.5.3 requires the accessible name to contain the visible label text, best at its start. Here it does not.
    - The visible label is "3 new messages ↓". The name is "New messages", which is a part of the label, not a container of it.
    - In English, speech input still works with "click new messages", but "click 3 new messages" does not match.
    - In Arabic the visible noun changes with the plural form (رسالة / رسالتان / رسائل). The name "رسائل جديدة" shares words with the label only in the few form (3–10), not in the 1, 2 or 11+ forms.
  - **Why it is accepted** (decision of 2026-12-08): the two criteria conflict.
    - Criterion 1 puts the count in the visible text.
    - Criterion 4 limits what a screen reader hears to once per 3 s.
    - A name that contains the count changes on every line, and a focused button would then be re-read on every frame. That breaks criterion 4 for screen-reader users, who are the larger group affected.
    - The count stays available to them through the live region. The stable name stays predictable for speech-input users.
  - Splitting the sentence into a translated part and an `aria-hidden` number was rejected: it would concatenate word order, which ADR-005 forbids, and Arabic's 1 and 2 forms have no number to hide.

Rejected:

- `aria-live` on the button itself: every line would be announced.
- A debounce: in a busy chat the stream never pauses, so it would never fire (the same reason as in ADR-006).

## Consequences

- The `web.chat.newMessages` key is replaced by three keys:
  - `web.chat.unread`: the visible text, plural, 6 Arabic forms;
  - `web.chat.unreadAnnouncement`: the live-region text, plural, 6 Arabic forms;
  - `web.chat.unreadLabel`: the fixed accessible name, not plural.
- **Arabic digits:** counts use the CLDR default for `ar`. With the current ICU (CLDR 48) that is Latin digits ("3 رسائل جديدة ↓"). This change does not pick a numbering system. Using Arabic-Indic digits would be a separate, app-wide decision (ADR-005).
- **Open before release:** a native speaker must review the Arabic wording of the three keys, like the rest of the catalog (ADR-005).
- `pnpm perf` gains a second run: 800 events/s while scrolled up, with the same budgets. It checks that the button really counts the storm.
  - Seven runs, Apple Silicon, CPU slowed 6×, at 800 events/s. The ranges are generated from the run logs, not copied by hand.
  - Scrolled up: 56.9–60.2 fps, p95 frame 16.7–33.3 ms, p95 queue delay 2.3–19 ms, no long tasks.
  - At the bottom: 59.9–60.2 fps, p95 frame 16.7–16.8 ms, p95 queue delay 1.7–3.6 ms, no long tasks.
  - **Recurring scrolled-up outliers, within budget.** One run had a p95 queue delay of 19 ms and another a p95 frame of 33.3 ms; the budget for both is 50 ms. Both came from scrolled-up runs after the deletion tracking was added, 2 of those 5 runs.
  - That is a smaller margin than at the bottom. It may be the scan's cost or machine noise, and it is worth watching if the 200-line scan grows.
