# A-05-07 Tickets and the public QR status read

Status: Planned · Tier: T0 (a public route, tokens) · Branch: `feat/A-05-07-tickets-and-qr-page`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 14 (data), 15 (reprint), 16 · Requirements: SCH-28 · Decisions: OD-166, OD-168

After [A-05-06](A-05-06-waiting-room-screens.md) (branch ticket settings). The printed page and the public page are drawn in A-05-12.

## Goal
Each waiting patient's ticket has the data it prints (clinic, branch, doctor or room label, number, «قبلك N», expected time, QR) and a random token; anyone holding the QR sees their place, ahead count, expected time and delay, never personal data, until the branch day ends.

## Plan
1. **Contracts** — `GET /queue/entries/:id/ticket` (staff; ticket data and the QR URL), `POST /queue/entries/:id/reprint`; public `GET /public/queue/:token` (state `waiting | called | done | cancelled | expired | not_synced`, now, number, ahead, expectedAt, delay).
2. **Database** (expand only) — `queue_ticket_token` (tenant, entry, token hash, expires at branch day end, minted offline): FORCE RLS, isolation case; the public lookup through one `SECURITY DEFINER` function by hash returning codes and numbers only.
3. **API** — 128-bit tokens, hashed at rest, never logged (redaction test on logs and spans); unknown and expired answer alike without a measurable timing difference; per-IP rate limit; `noindex` and `Cache-Control` headers; reprint audited.

Tests written first: expiry at the branch day end (zone, fake clock); unknown token 404 timing check; leak test of the public answer; rate limit; token absent from logs and spans; reprint audit; isolation case.
Estimated hand-written lines: ~2,700.

## From A-05-01
Rows: `ticket` in arrival and walk-in answers (`Ticket` shape, width and label from settings), reprint `GET /queue/entries/:id/ticket` (`copy: true`), the public read `GET /public/queue/:token` with `clinicPhone` (I22), 410 `expired`, 404 `not_synced` for the offline token format (G25). Criteria 40, 46. Golden images of the drawn tickets (80 and 58 mm; normal, «مؤقت», «نسخة»).
Names: reprint is `GET /queue/entries/:appointmentId/ticket` (`copy: true`), not `POST …/reprint`; the public read is `GET /public/queue/:token`. The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~2,700 + phone ~30 + offline token format ~80 = **~2,800**.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —
