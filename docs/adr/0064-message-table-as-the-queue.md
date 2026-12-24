# ADR-0064: Patients' messages wait in their own table; no pg-boss

Status: Accepted (Claude under the owner's delegation, 2026-12-24, OD-284; reversible) · Date: 2026-12-24 · Deciders: Claude, told to the product owner · Amends: [ADR-0003](0003-nestjs-modular-monolith.md) (the queue), [ADR-0036](0036-whatsapp-gateway-pacing-and-reverse-verification.md) (pg-boss per session)

## Context
ADR-0003 and ADR-0036 name pg-boss as the job queue, and spike 0.3-S5 used it to send one message at a time for a clinic's WhatsApp session. Building A-09-03 showed that the queue would hold a second copy of what the `message` table must hold anyway: the state a member sees, its reason, its attempts and its history for 12 months. Whether a message still goes is decided from the clinic's rows at the moment it leaves, under row-level security, not from a job's payload.

## Decision
- **The `message` table is the queue.** A row is planned in the transaction that changes the appointment, the delay or the plan, so neither exists without the other. Its key (appointment, event, time) makes it exist once.
- **A worker inside the API looks every 5 seconds.** One narrow function returns only the ids of clinics with something due (as ADR-0051 does for counts); each clinic is then handled in a transaction of its own, under its own scope.
- **One send at a time** is kept by locking the clinic's WhatsApp row and by the time of its next send, written in that row. Several API processes can run: the lock decides.
- **A send that never reported back** is marked as possibly sent after two minutes and is never sent again by itself.

## Consequences
+ One truth: no job can disagree with the row the clinic sees, and nothing needs a sync between them.
+ No extra schema, database role or package; a job's payload cannot hold a phone or a name.
+ Nothing is kept in a database session, so it works behind PgBouncer.
− Pacing, retries and purging are our own code, with their own tests.
− A look every 5 seconds even when nothing waits: one indexed query over all clinics.
− Other work that needs a queue (exports, files) decides for itself; this does not forbid pg-boss there.

## Alternatives considered
- **pg-boss with one queue per clinic:** a second state to keep true, a schema and role outside row-level security, and jobs to find and cancel at every move or cancellation.
- **A separate worker process:** a second thing to deploy and watch before one clinic uses it. The worker can move out later without changing the table.
