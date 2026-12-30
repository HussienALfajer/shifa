# B-02-05 Screens: sending the plan, reception and booking

Status: Planned · Tier: T1 · PR: auto-merge · Branch: the thread's
Specs: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), criteria 16, 20, 22, 23, 25 on screen · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-05 · Requirements: DEN-30
Needs: B-02-03, B-02-04.

## Goal
The dentist sends a plan; reception sees what was accepted, calls and books.

## Plan
1. Preview and sending in the plan and in «ما يراه المريض», every state of the release.
2. Reception's plan, booking from it with the sum of the minutes.
3. «ردود جديدة من التطبيق» and its count on the home page.

Tests written first: journeys: sent, answered, handled, booked; a missed appointment frees the treatment; nothing of the chart on reception's screen.
Estimated hand-written lines: ~4,000.
Reviewers: `reviewer`, `critic`.

## From B-02-04
- **Moving an appointment booked from a plan:** when its length differs from its type's, pass `durationMinutes` (end minus start) to `GET /scheduling/free-time`, otherwise the page offers times that are too short (409 on saving).
- **Booking:** `planItemIds[]` and `durationMinutes` go together; `durationMinutes` alone is a 400. A 409 `item_booked` or `item_not_accepted` names the treatments in `itemIds`: read the plans again.
- **`GET /billing/plan-answers` and `GET /home`** may be polled with the background mark; there is no live signal.
- `DeskPlan.dentistMemberId` is null when the dentist left: choose another. `net` is absent for who sees no amounts.
- 409 `already_handled` carries `answerHandled` (`at`, `byName`).

## From B-02-03
- **Where it goes:** `packages/web-shell/src/clinical/plans/`; the card beside a plan is `sum-card.tsx` (its acts follow `plan.allowed`; `send` is not shown yet), one write at a time goes through `use-plans.ts` (`write`), which also tells a conflict.
- **An answer from the app** is said already (`answerApp`), and one that was for an earlier offer names that offer.
- **Never read the plans again under an open question:** a signature is of the offer it was drawn for (`onAsking` in `plans-tab.tsx`); a new dialog of a plan is opened from `plan-view.tsx`, so it is covered.
- **Test data:** the server of plans in `test/b02-plans-server.ts` answers `app` as never sent (`NOT_SENT` in `b02-plans-book.ts`) and `appointment: null`.
- The signature pad is `SignPad` of `@shifa/ui`.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
