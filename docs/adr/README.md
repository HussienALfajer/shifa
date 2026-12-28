# Architecture Decision Records

Status: Living index · Last updated: 2026-12-25 · Owner: product owner
Sources: [ADR-0001](0001-record-architecture-decisions.md)

Purpose: this folder holds every decision that shapes Shifa's architecture, product structure or way of working. Research in `docs/research/archive/` is evidence; these files are the decisions. Where the two disagree, the ADR wins.

## Rules
- One decision per file, named `NNNN-kebab-title.md`, numbered in order.
- **Accepted** and superseded ADRs are never rewritten. Only the status line may change (`Superseded by ADR-NNNN`), never back to Proposed. To change a decision, write a new ADR that supersedes the old one and link both ways.
- **Proposed** ADRs may be edited until accepted; each names the open decision that blocks it (see [open decisions](../open-decisions.md)).
- A decision Claude takes that can be undone is **Accepted (delegated)** at once and needs no confirmation (OD-303). One on money, patient data, law, permissions or anything hard to undo stays **Proposed** and stands in [open decisions](../open-decisions.md) until the owner answers; then the Status line names the owner and the date. Only ADRs from before 2026-12-25 may say "pending owner confirmation".
- Keep each ADR short (about 3 KB at most). Cite research as `[RN-xx §n]` (ID map in [research index](../research/README.md)).
- Code and docs must follow Accepted ADRs; a PR that contradicts one must add a superseding ADR first.

## Template
```markdown
# ADR-NNNN: <Title>

Status: Proposed | Accepted | Superseded by ADR-NNNN · Date: YYYY-MM-DD · Deciders: ...

## Context
What forces are at play; facts with citations.

## Decision
What we will do, stated precisely.

## Consequences
+ positive effects
− negative effects / costs / risks

## Alternatives considered
- Option: why not chosen.

## Sources
[RN-xx §n], links
```

## Index
| # | Title | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-monorepo-pnpm-turborepo.md) | Monorepo with pnpm workspaces + Turborepo; TypeScript and Flutter in one repo | Accepted |
| [0003](0003-nestjs-modular-monolith.md) | Backend: NestJS 12 modular monolith with bounded contexts and a transactional outbox | Accepted |
| [0004](0004-postgresql-pooled-tenancy-rls.md) | PostgreSQL 18, pooled multi-tenancy, FORCE RLS, tenant routing table | Accepted (amended by 0030) |
| [0005](0005-drizzle-withtenant.md) | Data access with Drizzle and a withTenant() transaction wrapper | Accepted (amended by 0030, 0043) |
| [0006](0006-one-organisation-model.md) | One organisation model; global practitioner and patient identities | Accepted |
| [0007](0007-configuration-layers.md) | Entitlements, feature flags and cascading settings; per-doctor features as gated modules | Accepted |
| [0008](0008-custom-fields.md) | Custom fields: definitions registry + JSONB with fixed limits | Accepted |
| [0009](0009-clinical-templates-specialty-packs.md) | Versioned clinical templates + specialty packs; Release 1 = general, dental, orthopedics | Accepted |
| [0010](0010-web-apps-stack.md) | Web apps: React 19 + Vite + TanStack Router SPA/PWA; Next.js 16 for booking pages | Accepted |
| [0011](0011-design-system-base-ui.md) | Custom design system on Base UI with DTCG tokens shared with Flutter | Accepted (amended by 0039) |
| [0012](0012-flutter-patient-app.md) | Patient app in Flutter (official MVVM + Riverpod 3) | Accepted |
| [0013](0013-api-contract-openapi-zod.md) | REST + OpenAPI 3.1 from named Zod schemas; generated TS and Dart clients | Accepted |
| [0014](0014-offline-sync-engine.md) | Offline reception and patient app; sync engine chosen by spike | Accepted (engine in 0031) |
| [0015](0015-realtime-centrifugo.md) | Realtime with Centrifugo fed from the outbox | Accepted |
| [0016](0016-identity-better-auth-reverse-whatsapp.md) | Better Auth; reverse WhatsApp phone verification; no SMS | Accepted (amended by 0036, 0044) |
| [0017](0017-notifications-push-whatsapp.md) | Push + in-app inbox primary; WhatsApp via self-hosted WAHA secondary | Accepted (amended by 0036, 0038) |
| [0018](0018-money-three-currencies.md) | Money: SYP/TRY/USD, minor units, clinic rates, mixed-currency receipts, cash sessions | Accepted |
| [0019](0019-imaging-orthanc-ohif.md) | Imaging: unmodified Orthanc per tenant behind our gateway; OHIF viewer | Accepted (amended by 0035) |
| [0020](0020-voice-calling-voice-packs.md) | Voice calling with pre-generated TTS voice packs played locally | Accepted (amended by 0037 and 0059) |
| [0021](0021-supporting-services.md) | Garage, Valkey, Gotenberg, ExcelJS, Postgres Arabic search | Accepted (amended by 0034, 0062) |
| [0022](0022-deployment-portable-hosting.md) | Docker Compose + Kamal on portable hosting; location pending legal opinion | Proposed (OD-01) |
| [0023](0023-no-real-patient-data-in-dev.md) | No real patient data in development or AI-agent environments | Accepted |
| [0024](0024-licensed-clinical-content-gating.md) | Licensed clinical content gated per tenant until licences are signed | Accepted |
| [0025](0025-development-methodology-claude-code.md) | Development methodology: Claude Code, harness-first, risk tiers | Accepted (bypass rule superseded by 0027; PR size, tiers and reviews by 0067) |
| [0026](0026-public-repository.md) | Public GitHub repository; private notes stay local | Accepted |
| [0027](0027-owner-chooses-permission-mode.md) | The owner chooses the Claude Code permission mode; `bypassPermissions` allowed | Accepted (secret rules superseded by 0028) |
| [0028](0028-allow-all-permissions-and-auto-merge.md) | Allow all Claude Code permissions, including secret files; auto-merge every PR | Accepted (auto-merge of every PR amended by 0067) |
| [0029](0029-backup-targets-and-local-operations-stack.md) | Backup targets (RPO 5 min, RTO 4 h), local-first operations stack, WSL2 primary | Accepted |
| [0030](0030-pgbouncer-transaction-mode-tenant-context.md) | PgBouncer in transaction mode with transaction-scoped tenant context; `server_reset_query_always` and other required settings | Accepted |
| [0031](0031-offline-sync-custom-outbox.md) | Offline sync with a custom outbox (command log, idempotency keys, pull endpoint); decides ADR-0014 | Accepted |
| [0032](0032-slice-size-budget-4000-lines.md) | Slice and PR size budget about 4,000 hand-written lines (CI warns, never fails) | Superseded by 0067 |
| [0033](0033-pre-pr-fast-verify-ci-full-gate.md) | Before a PR, fast `verify` locally; CI's `verify (full)` is the full gate (full locally only for build/boot, DB harness, drift, CI) | Accepted |
| [0034](0034-arabic-output-and-name-search.md) | Arabic output and name search: Gotenberg 8 settings, Vazirmatn, roll-paper and thermal raster rules, one normaliser with shared vectors, stored key; amends 0021 | Accepted (amended by 0052) |
| [0035](0035-imaging-storage-upload-and-edge-push.md) | Imaging storage, upload and edge push: Garage bucket and key per tenant, encrypted objects, own chunked resumable upload, Transfers through the gateway with an edge queue; amends 0019 | Accepted |
| [0036](0036-whatsapp-gateway-pacing-and-reverse-verification.md) | WhatsApp gateway, pacing and reverse verification: WAHA GOWS with PostgreSQL storage, one container per role, signed webhooks, `@lid` resolution, acks by message key, pg-boss pacing, admin-confirmed breaker, phrase-bound codes; amends 0016 and 0017 | Accepted (amended by 0060, 0061) |
| [0037](0037-voice-silma-self-hosted.md) | Voice calling with self-hosted SILMA TTS and no cloud vendor; generation, fallback, normalisation and display playback rules; amends 0020 | Accepted (amended by 0059) |
| [0038](0038-push-send-policy-device-state-and-inbox.md) | Push send policy, device-state reporting, receipts and inbox rule; FCM stays primary on emulator evidence until the real-phone run; amends 0017 | Accepted |
| [0039](0039-ui-sdk-headless-base.md) | UI SDK as the headless base of `packages/ui` with an RTL gate and Base UI fallback; code-first design source, light and dark together; amends 0011 | Accepted |
| [0040](0040-design-first-in-claude-design-code-as-source.md) | Design first in a Claude Design project ("Shifa": design system synced from code, guide, component sheets, screens); code is the source of truth; the owner approves sheets and screens before code; amends 0039 and 0025 | Accepted (amended by 0042) |
| [0041](0041-ui-sdk-skill-not-vendored-agent-bridge-off.md) | The upstream `ui-sdk` skill is not vendored (our `/ui-component` skill holds the guidance); the agent bridge stays off, with the conditions for any later use; amends 0039 | Accepted |
| [0042](0042-screens-drawn-per-ui-batch-with-analysis.md) | Screens: `/spec` writes a screen inventory in words; each UI batch slice draws its screens after the API, with an analysis of API gaps, spec gaps and creative improvements, then the owner approves; amends 0040 | Accepted (amended by 0046 and 0047) |
| [0043](0043-database-roles-auth-and-platform.md) | Two more database roles: `shifa_auth` (identity, setup links, own memberships) and `shifa_platform` (audited super-admin work); privileges keep both off clinic data, role-specific policies need a reason; amends 0005 | Accepted (amended by 0050 and 0051) |
| [0044](0044-better-auth-as-library-behind-nest-routes.md) | Better Auth as a library behind Nest routes (no handler, no organization plugin; phone-number and two-factor plugins; adapter on `withAuth()`; `__Host-shifa.sid` sessions with our idle and absolute limits); amends 0016 | Accepted (amended by 0045) |
| [0045](0045-own-totp-and-platform-admins.md) | Own TOTP (last step stored, lock, skew hint) instead of Better Auth's two-factor plugin; MFA state on the session and the `@BeforeMfa` gate; super admins in `platform_admin`, created by the seed only; amends 0044 | Proposed (built; waits for the owner) |
| [0046](0046-full-api-use-and-components-drawn-with-screens.md) | Every UI batch uses the whole API it sits on (route, field and error table; gaps and unprofessional answers reported for the owner to add); a missing component is drawn on its own sheet with every state and at once on its screens, approved or changed with them, then built with `/ui-component` and synced; amends 0042 and 0040 | Accepted (amended by 0047, 0048 and 0049) |
| [0047](0047-screens-drawn-before-the-api-with-a-contract.md) | Screens of a spec are drawn in a design slice before the API, with a screen-to-API contract table and improvements costed for the owner; API slices deliver and test the contract; UI code slices come last on the finished API, split by budget; amends 0042 and 0046 | Accepted (amended by 0049 and 0053) |
| [0048](0048-components-canvas-holds-the-coded-components.md) | The "Shifa Components" canvas (was "Shifa Components (proposals)") holds one sheet per coded component, mounted from the design system's bundle and working in Play, rebuilt after each sync; a "Proposals" page holds component-only sheets until they are coded and synced; amends 0040 and 0046 | Accepted |
| [0049](0049-screens-canvas-shows-the-coded-screens.md) | "Shifa Screens · Clinic web" holds one sheet per coded screen (a desktop and a phone board), each board clinic web itself on a fake server typed from the contracts, any state and server answer in light or dark chosen in Tweaks, working in Play and rebuilt from the code; its four batch pages deleted; screens not yet coded are drawn on a "Proposals" page; amends 0046 and 0047 | Accepted |
| [0050](0050-support-grant-and-handoff-session.md) | Support access as a reasoned, time-boxed grant (one open per super admin and clinic), a single-use 2-minute hand-off token in the clinic web URL's fragment, and a separate support session (`__Host-shifa.support`, synthesised owner reads); writes refused by the guard and a READ ONLY transaction; every request audited; amends 0043 and 0044 | Accepted (by Claude under the owner's delegation, 2026-11-27; pending owner confirmation) |
| [0051](0051-integers-only-count-functions-across-clinics.md) | Integers-only SECURITY DEFINER count functions across clinics for `shifa_platform`: integer results only (keyed by input position), each clinic read under its own tenant policies, only inside named platform actions, listed in `COUNT_FUNCTIONS` and pinned in the privilege test; amends 0043 | Accepted (by Claude under the owner's delegation, 2026-11-27; pending owner confirmation) |
| [0052](0052-patient-name-search-on-a-token-table.md) | Patient name search on a token table: word-prefix tokens matched by equality under RLS (no LEAKPROOF, no superuser, no service), ranked by whole words then trigram similarity; key version 2 (format characters removed, stable Latin blocks lower-cased) in TypeScript and Dart with shared vectors; phone tails; `POST /patients/search` with a per-member limit; amends 0034 | Accepted (the owner's design, OD-42 and OD-145; text delegated) |
| [0053](0053-design-slice-researched-and-drawn-in-full.md) | A design slice reads the repository's research and does its own thorough research before drawing; Claude draws with full authority, every spec gap answered and every recommended improvement drawn at once with its cost and source; the owner keeps, drops or changes each on the drawing, one screen at a time; amends 0047 | Accepted (one screen at a time superseded by 0067) |
| [0054](0054-patient-files-encrypted-in-the-api.md) | Patient files are encrypted in the API before they reach Garage: a data key per file, wrapped by the clinic's key, which is derived from a platform root key; one bucket and one Garage key per clinic; links signed for one person and five minutes; applies 0035 and 0021 (OD-237) | Accepted (mechanism by the owner, OD-237; details by Claude, pending owner confirmation) |
| [0055](0055-slice-built-straight-through-checks-at-the-end.md) | A slice is built straight through, tests written first but not run, with its tests, `verify` and reviews once at the end; no build checkpoints; the Stop hook stays quiet while `.claude/state/building` exists; amends 0032 and OD-195 | Accepted |
| [0056](0056-checking-effort-critic-and-opus-5-6.md) | Outside a slice a change gets its tests by path and `verify` once; `/tweaks` applies a round of the owner's small changes with no checks until the round ends; a fresh-context `critic` agent reviews drawings and screens before the owner sees them (two rounds at most); the repository names `claude-opus-5-6`; amends 0055 and the model of 0025 | Accepted (delegated, 2026-12-25) |
| [0057](0057-device-key-for-what-waits-offline.md) | What a member writes offline (note text, vitals, diagnoses, files) is kept on the device under a key per clinic and member that the server derives and gives to that member's session only; in memory in the browser, never on its disk; stores deleted after 30 days; an offline sign-out is finished on the server at the next answer | Accepted (by Claude under the owner's delegation, 2026-12-23; pending owner confirmation) |
| [0058](0058-issued-documents-printed-and-kept-from-one-template.md) | Issued documents are printed by the browser and kept as an encrypted PDF from one template package; pages laid out by a script inside the page, allowed by its hash; pictures inside the answer; the PDF made after issuing by a worker per clinic with retries; Gotenberg 8.40.0 internal, uploaded files only; amends 0034 | Accepted (by Claude under the owner's delegation, 2026-12-24; pending owner confirmation) |
| [0059](0059-voice-pack-made-once-ready-destinations.md) | One voice pack made ahead on the owner's machine and approved clip by clip for all clinics; numbers and about 60 ready destinations, no speech generation in production; amends 0020 and 0037 | Accepted |
| [0060](0060-whatsapp-opt-out-stays-and-hidden-numbers.md) | A WhatsApp opt-out lasts until the patient writes `اشتراك` or uses the opt-in link; a sender whose number is hidden neither verifies nor opts in; amends 0036 | Accepted |
| [0061](0061-password-recovery-phrase-of-its-own.md) | A code for a new password counts only after a phrase that says so; every other phone proof keeps the common phrase; amends 0036 | Accepted |
| [0062](0062-clinic-export-by-table-classification.md) | A clinic's full export decided table by table in the classification (a new table fails the check until decided), written as an AES-256 archive; Excel written with `write-excel-file` instead of ExcelJS; amends 0021 | Accepted |
| [0063](0063-patient-account-outside-clinics-and-published-directory.md) | The patient's account, family and consents are global; a link row in each clinic joins a person to one chart with its access; a separate patient principal and database role read clinic by clinic; public search reads a published copy with public fields only | Accepted |
| [0064](0064-message-table-as-the-queue.md) | Patients' messages wait in their own table, read by a worker in the API every 5 seconds; no pg-boss for them; amends 0003 and 0036 | Accepted |
| [0065](0065-patient-app-built-with-fewer-packages.md) | The patient app draws its two signature animations in Flutter (no Rive) and generates only its API client and words (no freezed); riverpod_lint and crash reports wait; amends 0012 | Accepted |
| [0066](0066-ci-shards-and-docs-only-pushes.md) | CI runs the e2e journeys in eight shards and `@shifa/web-shell`'s tests in two; a push to main that changes only `docs/` runs `verify docs`, as such a pull request does; amends OD-34 and OD-195 | Accepted |
| [0067](0067-real-gates-larger-slices-and-one-card-approval.md) | Slices of 5,000 to 8,000 lines with named parts above that; tiers and gates as they really are, a short list of changes that wait for the owner's click, a second look at T0 fixes; drawings approved on one card per checkpoint; who decides what; supersedes 0032, amends 0025, 0028 and 0053 | Accepted |
| [0068](0068-proven-pushes-and-nightly-run.md) | A push to main skips the parts that its pull request passed in full on the same tree; a nightly run repeats everything three times; one issue says when main is red; five API shards, screenshots apart, speed targets at night; amends OD-34, OD-195, 0033 and 0066 | Accepted |
| [0069](0069-reach-of-a-word-given-by-a-person.md) | A clinic's word on a phone reaches that clinic only and waits a day for an account that is there; a return by identity paper and a web deletion follow the same day; support names the owner it helps; amends 0063 and 0036 | Accepted |
| [0070](0070-approved-drawings-copied-into-the-repository.md) | The approved boards and the session files are copied into the public repository, so that both of the owner's Claude accounts have them; links stay out; amends 0040 | Accepted |
| [0071](0071-only-the-change-is-checked-before-a-pr.md) | Before a PR a session checks only what it changed (format, typecheck and lint of the changed packages, tests by path); CI's `verify (full)` checks the rest and blocks the merge; amends 0033, 0055 and 0056 | Accepted |
