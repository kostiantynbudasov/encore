# Review rubric (judge)

Score each area **pass / concern / fail** and cite `file:line`. A single fail means the verdict cannot be APPROVE.

1. **Criteria.** Is every acceptance criterion met, and does its evidence actually prove it? Are there tests that pass whatever the code does: asserting the mock, asserting the implementation instead of the behaviour, or never failing?
2. **Correctness.** Concurrency, ordering, reconnects, error paths, empty, loading and over-limit states. Money and moderation rules hold on the server, not only in the UI.
3. **Architecture** (checkable rules, see `CLAUDE.md`):
   - dependencies point inwards (lint-enforced);
   - state-changing rules live in `packages/domain`;
   - shared browser logic is a plain factory testable without mounting;
   - no layer added without a rule to protect.
     Fail an over-engineered change as readily as a shortcut.
4. **Contracts and data.** Contract changes stay backward compatible, or are flagged as a one-way door. Migrations are additive or flagged.
5. **Tests.** At the cheapest layer that can prove the point (ADR-004), and named after the requirement. No new escape hatches. No weakened assertions.
6. **UX and accessibility.** Keyboard, labels, live regions, RTL (logical CSS, `<bdi>` around user text), all text translated, loading/empty/error states.
7. **Performance.** No per-event work that grows with list size on hot paths (ADR-006). No new dependency without a reason.
8. **Docs.** A trade-off has an ADR; `FEATURE_MAP.md` and `SPEC.md` follow user-visible changes.

**Verdict:**

- **APPROVE**: nothing above concern.
- **CHANGES**: fixable within the current approach. List each fix.
- **REDESIGN**: the approach itself is wrong. Say what should replace it.

List one-way doors under **Human sign-off** whatever the verdict.
