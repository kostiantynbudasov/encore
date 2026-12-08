# Corrections that became checks

Every row is a mistake that once happened and is now caught automatically (REGULATION rule 5). Add rows with `/make-check`; never delete one without a human decision.

| Date       | What went wrong                                                                          | Check that now catches it                                                            |
| ---------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 2026-12-08 | Auto-scroll watched the list length, which stops growing once the feed is full           | `apps/web/src/stream/ChatPanel.test.ts` "keeps following when the feed is full…"     |
| 2026-12-08 | A message deleted while offline came back after reconnect (history merged, not replaced) | `packages/client/src/stream/chat.test.ts` "a message deleted while offline is gone…" |
| 2026-12-08 | A lost answer could turn a gift retry into a second charge                               | `apps/api/test/gifts.int.test.ts` "5 concurrent copies of one clientId…"             |
| 2026-12-08 | Physical `left`/`right` CSS broke RTL                                                    | `scripts/check-logical-css.mjs` in `pnpm lint`                                       |
| 2026-12-08 | A test was weakened or skipped to get green                                              | `scripts/check-escape-hatches.mjs` in `pnpm lint` (ratchet on `escape-hatches.json`) |
