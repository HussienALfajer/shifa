# Backlog

Status: Living · Last updated: 2026-12-26 · Owner: product owner

Work that is worth doing but blocks nothing. What blocks a release is in [release blockers](../release-blockers.md), a question for the owner in [open decisions](../open-decisions.md).

## Rules
- **One line per item:** severity (`high`, `medium`, `low`) · what is wrong and where · when to do it · source (the slice or audit).
- **"When" is a trigger somebody will meet:** "when the refund dialog is next touched", "before a second API process". "Later" is not one. **now** means a small fix waiting for the next free session.
- **A slice never edits a shared file,** except to remove or move a line it closes, or to add a question for the owner. It writes what it leaves in `from-<slice-id>.md` in this folder, or no file when it leaves nothing. A later triage sorts those files into the areas below.
- **Under about 20 lines of code is fixed now,** in the same slice, not logged.
- **No realistic harm is dropped,** not logged. Patient data, money, clinic isolation, sign-in and data loss are never dropped without the line of code that solves them.
- **Before you change an area, read its file** and do the items whose trigger you just met.
- **Done or no longer true: delete the line** in the pull request that makes it so. Never strike it through; git keeps it.

## Areas
| File | Holds |
|---|---|
| [platform](platform.md) | super admin, entitlements, settings, support access, API core, audit |
| [identity](identity.md) | sign-in, sessions, team, roles, branches |
| [patients](patients.md) | chart, search, duplicates, custom fields, merge |
| [scheduling-queue](scheduling-queue.md) | calendar, queue, tickets, waiting-room screens, offline reception |
| [billing](billing.md) | prices, invoices, payments, cash sessions |
| [clinical](clinical.md) | visits, prescriptions, printing, patient files |
| [messaging-voice](messaging-voice.md) | WhatsApp, notices, voice calling |
| [public-patient-app](public-patient-app.md) | public site, online booking, patient account and app |
| [reports-export](reports-export.md) | reports, statements, the full export |
| [ui](ui.md) | `packages/ui`, tokens, `shifa_ui`, translations |
| [engineering](engineering.md) | CI, `verify`, tests, lint, docs |
| [operations](operations.md) | deployment, backup, telemetry, local stacks |
| [later-phases](later-phases.md) | dental, orthopedics, imaging |
