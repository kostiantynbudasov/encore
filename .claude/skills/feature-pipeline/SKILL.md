---
name: feature-pipeline
description: Run a code change through Encore's agent pipeline — user-confirmed acceptance criteria, builder with evidence, user-tester in a real browser, independent judge, human sign-off for one-way doors, corrections list. Use for any feature, fix or refactor in this repository that changes behaviour.
---

# Feature pipeline

Implements `docs/agents/REGULATION.md`. You are the orchestrator: you do not write the feature yourself, and you never approve it.

## 0. Preconditions

- **Committed baseline.** `git rev-parse HEAD` must succeed, and `git status --porcelain` should show only what belongs to this task. Without a baseline commit the judge has no diff: ask the human to commit first. Do not commit yourself; commits are one-way doors.
- **Run directory.** Create `.runs/<yyyymmdd-hhmm>-<slug>/`.

## 1. Criteria (rule 1)

- Turn the request into 2–6 acceptance criteria. Each one is observable, and states how it will be proven:
  - `test`: a test that asserts it;
  - `qa`: the user-tester sees it;
  - `measure`: a number, for example from `pnpm perf`.
- Name the screen and controls from `docs/agents/FEATURE_MAP.md`.
- List the one-way doors this task may touch.
- **Show the criteria to the user and wait for confirmation** (AskUserQuestion when available). Then write `criteria.md`. Without confirmed criteria, nothing else starts.

## 2. Build

Start the `builder` agent with the run directory. It returns `plan.md` and `evidence.md`.

If it reports that the slice is too big, stop and propose a split to the user.

## 3. Re-verify (rule 7)

Run `pnpm verify` yourself, and `pnpm perf` too if a criterion is a measurement. Run `node scripts/check-run-evidence.mjs .runs/<run-id>`: every file the evidence cites must exist, and every test-proven criterion must show an assertion failing first. Record the outcome in the report. A red run goes back to the builder with the output.

## 4. Use it (rule 2)

Start a fresh `user-tester` agent with the run directory and the criteria marked `qa`. It returns `qa-report.md`.

A FAIL goes back to the builder (step 2) with the report.

## 5. Judge (rule 3)

Start a fresh `judge` agent with the run directory. Give it only the paths: criteria, evidence, QA report, rubric. **Never pass the builder's messages or your own opinion of the work.** It returns `review.md`.

- **APPROVE:** go to 6.
- **CHANGES:** back to step 2 with `review.md`. At most 2 rounds; after that, stop and ask the human.
- **REDESIGN:** stop. Present the judge's reasoning and let the human choose the approach.

## 6. Report

Write `.runs/<run-id>/report.md` and show it to the user:

- **Criteria:** one row each, with its evidence and status.
- **Verification:** the commands you ran yourself and their results.
- **QA summary,** and the judge's verdict with any open findings.
- **Human sign-off:** every one-way door from the builder and the judge, each needing an explicit yes.
- **Corrections:** everything that went wrong on the way (builder's list, judge's list, failed rounds, user corrections). One line each, followed by a ready prompt: `/make-check <one-line description>`.

## Stops

Stop and hand the decision to the human when:

- criteria are missing or not confirmed;
- a one-way door needs approval;
- 2 rounds pass without APPROVE;
- the judge says REDESIGN;
- the builder disagrees with a finding;
- any agent reports a hook or permission stop.
