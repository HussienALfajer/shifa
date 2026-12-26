# Release blockers

Status: Living · Last updated: 2026-12-26 · Owner: product owner

What must be true before the gate it stands under. One line each: what, who, source. Delete a line in the pull request that closes it. Everything else is in the [backlog](backlog/README.md).

## Before the first production deploy

Needs the owner: OD-01 (hosting and the law), OD-03 (legal entity) in [open decisions](open-decisions.md).

- **The reverse proxy and the visitor's address.** `trustProxy` is off (`apps/api/src/app.ts`), so behind a proxy everybody shares one address: 30 failed sign-ins lock out every clinic, and all public limits are one bucket. The outermost proxy overwrites `X-Forwarded-For`, the API trusts that one hop only (test that a forged header is ignored), `/api` and `/api/` match exactly, `/health/*` is not public, sign-in is limited per address, and tokens in addresses do not reach the logs. Sources: 0.2-06a, A-01-02, A-01-06, A-05-07, A-11a-03, A-11a-04; [public site](process/public-site.md).
- **Security headers.** Clinic web and admin web have no Content-Security-Policy, `nosniff` or `frame-ancestors`. The policy must allow `blob:`, `data:` pictures and the print script by its hash (ADR-0058). Source: A-01-06.
- **PgBouncer checked at start.** ADR-0030 says the API refuses to start unless `pool_mode` and `server_reset_query_always` are right; nothing checks it. A wrong value could carry one clinic's session state to the next. The role check must also hold after a PgBouncer reload. Sources: 0.3-S2b, 0.3-S2c.
- **Database roles and secrets.** `shifa_auth`, `shifa_platform` and `shifa_patient` with their own secrets, in PgBouncer's user list and the API's addresses; `TEMPORARY` really revoked. Sources: A-01-01, 0.3-S2b.
- **Backups of production.** The scripts know the local stack only: needed are an off-site second repository with its own freshness check, a scripted switch to a new primary, a restore drill that checks all four roles, and Garage's backup without `exports/`. Sources: 0.2-09c, A-01-01, A-12-04.
- **Centrifugo and Valkey closed off.** Centrifugo's API, `/metrics` and `/health` on an internal port; Valkey with a password on an isolated network. Source: A-05-05, [realtime](process/realtime.md).
- **Gateway, file storage and PDF service as their notes say:** no published ports, the host's firewall limits the gateway, the proxy never forwards `/webhooks/`; the gateway's databases only in encrypted backups (whoever has one can act as the number); the API with its own storage token; no route out for the PDF service. Sources: the "Production notes" of the [gateway](process/whatsapp-gateway.md), [file storage](process/file-storage.md) and the [PDF service](process/pdf-service.md).
- **Owner: where open security findings live** once real clinics depend on the system. Today this public repository lists them (this page, the backlog), which is acceptable only while nothing is deployed.
- **The deploy runbook.** Migrate, then start only the new build: an older one refuses to start against a newer chart table. Part of `/release` (OD-74). Source: A-03-08.
- **Load and failure rehearsal on staging,** with PgBouncer, TLS, telemetry, a deploy under load, a full disk and a power cut. Measure there the yearly revenue report (2 s; CI holds it to its limit only at night, ADR-0068), the public queue page and «مواعيد تحتاج نقلاً». Sources: [failure rehearsal](process/failure-rehearsal.md), A-12-02, A-05-07, A-04-05.
- **Two independent audits** of the whole product; each defence of the [threat model](security/threat-model.md) is tested on the staging copy. Source: [workflow §12](process/development-workflow.md).

## Before the first clinic publishes its page, or the app is handed out

- **Owner: a lawyer reads the privacy text** (version 1, written by Claude), including what the app's code reader may send to Google. Sources: A-11a-02, A-11b-05.
- **Owner: the app's identity and signing key** (OD-285), a cold start on a real cheap phone, and the lock, a PDF and sharing on a real Android 10. Source: [patient app release](process/patient-app-release.md).

## Before the first real patient

- **A second factor for all staff,** as a setting of each clinic: off at first, recommended to every owner at setup (OD-304, approved 2026-12-26). A drawing first.
- **A patient's «إيقاف» or «إلغاء» can still be lost** when the API is away for more than about nine hours, or the clinics' gateway restarts while it is: the gateway keeps what it could not deliver in memory only. Closing it needs reading the gateway's message history after an outage. Source: second sweep of the audit of phase A (M-2), [WhatsApp gateway](process/whatsapp-gateway.md).
- **Written confirmation of the WhatsApp gateway's licence** (ADR-0036). Source: [WhatsApp gateway](process/whatsapp-gateway.md).
- **Owner: clinical review.** A pharmacist reads the drug list and its groups (OD-10; the list stays hidden until then), an advisor the adult vital ranges (OD-17, OD-247). Sources: A-08-03, A-07-03.
- **Owner: the count after a send-back** (OD-199): after «إعادة العدّ» the cashier knows the expected balance and can type it, with no approver. Source: A-06-12.
- **Reception devices cannot be revoked,** so a stolen computer keeps its offline access; a member can also register any number of devices. Source: A-05-02.
- **Offline reception can lose or hide something:** a write whose answer is lost may land behind a later one (A-05-13); duplicate charts found at the sync are stored where nobody sees them (A-05-09); a device keeps a chart that left the member's reach until its next snapshot (A-05-08).
- **Offline cash:** a new snapshot while payments wait can make the sync refuse them (A-06-08); two receipts with one provisional number lose the second (A-06-08); after sign-out the waiting changes stay readable in the browser's store (A-06-13).
- **Billing corners:** after a refund of money paid before an installment plan, the plan is short (A-06-07); a deposit whose rate moved before the issue can leave an invoice that can be neither refunded nor voided (A-06-07).
- **The super admin on production hosts:** the setup link opens clinic web (A-01-07); a session is not bound to its app (A-01-06); the support cookie covers the whole browser, so a member's tabs can answer as the support session (A-02-10).
- **Sign-in on shared computers:** a pending change of the TOTP phone never expires (A-01-11, owner agrees the limit); an unused setup link stays in the browser's history for 72 hours (A-01-07, owner agrees the time); a sign-in in flight survives a password change (A-01-09).
- **The reception's second window** calls patients only while «الدور اليوم» is open. Source: A-10-04.
- **Manual runs on real devices, carried over:** two hours offline on two devices ([checklist](spikes/s1-manual-checklist.md), OD-37); push on real phones in Aleppo and Azaz (OD-52, OD-55); the thermal printer (OD-39).
