# Shifa documentation

Status: Living · Last updated: 2026-12-28 · Owner: product owner

Map of the documentation. Each kind of information has exactly one home; link to it instead of repeating it.

| Need | Go to |
|---|---|
| What Shifa is and for whom | [product/vision.md](product/vision.md) |
| Where work stands, and switching between the two Claude accounts | [handover.md](handover.md) |
| What Release 1 contains | [product/scope-release-1.md](product/scope-release-1.md) |
| Design principles, from the decisions taken | [product/design-principles.md](product/design-principles.md) |
| Arabic ↔ English terms | [product/glossary.md](product/glossary.md) |
| Phases, what is next, what waits for the owner | [roadmap.md](roadmap.md) (each slice's status: `node scripts/roadmap-status.mjs`) |
| Questions waiting for the owner | [open-decisions.md](open-decisions.md) |
| An answered question (`OD-NN`) | `git grep -n "\| OD-NN " docs/`; the rows are in `decisions/`, never read whole |
| What must be true before a release | [release-blockers.md](release-blockers.md) |
| Non-blocking follow-ups, by area | [backlog/README.md](backlog/README.md) |
| History, not read by sessions | `archive/` |
| Phase audits | [audits/](audits/) (latest: [A](audits/A-2026-12-26.md), [A-13](audits/A-13-2026-12-27.md), [B-02](audits/B-02-2026-12-30.md)) |
| How we build (Claude Code workflow, tiers, definition of done) | [process/development-workflow.md](process/development-workflow.md) |
| What a review looks for | [REVIEW.md](../REVIEW.md) |
| `verify`: modes, parts, caches, journeys | [process/verify.md](process/verify.md) |
| Start the whole product and look at it (`pnpm app:up`, demo data, accounts, screenshots) | [process/run-the-app.md](process/run-the-app.md) |
| Set up the development machine (WSL2, `pnpm env:check`) | [process/wsl2-setup.md](process/wsl2-setup.md) |
| Work in a Claude Code cloud session (what runs there, PRs without `gh`) | [process/cloud-sessions.md](process/cloud-sessions.md) |
| What costs time on the cloud machine and in the checks | [process/cloud-pitfalls.md](process/cloud-pitfalls.md) |
| The setup script of the cloud environment | [process/cloud-setup.sh](process/cloud-setup.sh) |
| The text pasted into the cloud Project | [process/project-instructions.md](process/project-instructions.md) |
| Traces, logs, metrics and errors locally (`pnpm obs:*`, PLT-52 scrubbing) | [process/observability.md](process/observability.md) |
| Backups, point-in-time restore and the restore drill (`pnpm backup:*`, PLT-51) | [process/backup-restore.md](process/backup-restore.md) |
| Files of the clinics: Garage locally (`pnpm storage:*`), production keys, changing the root key | [process/file-storage.md](process/file-storage.md) |
| The WhatsApp gateway: WAHA locally (`pnpm whatsapp:*`), linking, health, warnings, changing the image | [process/whatsapp-gateway.md](process/whatsapp-gateway.md) |
| The voice pack: making it (`pnpm voice:pack`), correcting clips, what the check demands | [process/voice-pack.md](process/voice-pack.md) |
| Setting up a waiting-room screen that speaks: the TV's volume, Fully Kiosk after a power cut, Chrome's autoplay | [process/voice-screens.md](process/voice-screens.md) |
| PDFs of issued documents: Gotenberg locally (`pnpm pdf:*`), copies that stay pending, changing the image | [process/pdf-service.md](process/pdf-service.md) |
| The edge: the reverse proxy, the visitor's address, security headers, the check of PgBouncer | [process/edge.md](process/edge.md) |
| The clinics' public site: running it, its settings, image and speed gate, what to do before the first clinic publishes | [process/public-site.md](process/public-site.md) |
| The patient app's release: the owner's key, the build, the store listing, what Play asks | [process/patient-app-release.md](process/patient-app-release.md) |
| The map of the public page: its file, how it is made and renewed | [process/map-tiles.md](process/map-tiles.md) |
| Load and failure rehearsal, kill switches | [process/failure-rehearsal.md](process/failure-rehearsal.md) |
| CI: what runs when, what to do on red, the nightly run and its issue | [process/ci.md](process/ci.md) |
| UI browser checks: component tests, Storybook with axe, screenshots (`pnpm ui:screenshots`); the design-system sync (`pnpm design-system:build`) | [process/ui-screenshots.md](process/ui-screenshots.md) |
| System shape and technology | [architecture/overview.md](architecture/overview.md) |
| What must stay true whatever fails | [architecture/invariants.md](architecture/invariants.md) |
| Design system | [architecture/design-system.md](architecture/design-system.md) |
| The dental chart: events, one way to write, access | [architecture/dental-chart.md](architecture/dental-chart.md) |
| Approved screen drawings, a copy | [design/screens](../design/screens/README.md) |
| Logo files and usage rules | [brand/logo.md](brand/logo.md) |
| What we protect, from whom, accepted risks | [security/threat-model.md](security/threat-model.md) |
| Architecture decisions | [adr/README.md](adr/README.md) |
| Requirements per domain | [domain/](#domain-documents) below |
| Legal, licensing, data handling, platform access | [compliance/](#compliance) below |
| Feature specs (written per feature with `/spec`) | `specs/` (by area, e.g. `specs/foundation/`) |
| Spike results (answer, evidence, risks) | `spikes/` (e.g. [spikes/s2-tenant-isolation.md](spikes/s2-tenant-isolation.md)) |
| Slice plans and hand-over | [slices/README.md](slices/README.md) |
| Research evidence (read-only) | [research/README.md](research/README.md) |

## Domain documents

| Document | Requirement IDs | Phase |
|---|---|---|
| [platform-and-configuration](domain/platform-and-configuration.md) | PLT | A |
| [scheduling-queue](domain/scheduling-queue.md) | SCH | A |
| [voice-calling](domain/voice-calling.md) | VOX | A |
| [clinical-records](domain/clinical-records.md) | CLN | A |
| [billing-multicurrency](domain/billing-multicurrency.md) | BIL | A |
| [messaging-and-verification](domain/messaging-and-verification.md) | MSG | A |
| [patient-app](domain/patient-app.md) | PAT | A |
| [dental](domain/dental.md) | DEN | B |
| [orthopedics](domain/orthopedics.md) | ORT | C |
| [imaging](domain/imaging.md) | IMG | D |

## Compliance

- [syria-data-law](compliance/syria-data-law.md) — Law No. 12/2024 and approvals
- [licensing-clinical-content](compliance/licensing-clinical-content.md) — PROMs, AO/OTA, terminologies
- [data-handling](compliance/data-handling.md) — patient data rules, synthetic data, retention, audit
- [platform-access-syria](compliance/platform-access-syria.md) — sanctions and access to Google, Meta, Microsoft, Apple services

## Conventions

- English for all repository content; the product UI is Arabic-first.
- Every document starts with Title, Status line, Sources and a Purpose paragraph.
- Cite research as `[RN-xx §section]`, decisions as `ADR-NNNN`, open questions as `OD-NN`, requirements by their IDs (e.g. `SCH-07`).
- Requirements without a tag are in Release 1; `(Later)` means after Release 1; `(Gated: …)` means it ships behind a licence or decision.
