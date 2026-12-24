# A-11b-02 The patient app's shell and components

Status: Planned · Tier: T1 (no patient data, no route of ours) · Branch: `feat/A-11b-02-app-shell-and-components` (a project thread uses its own)
Spec: [A-11b](../specs/patient-app/A-11b-patient-app.md), criteria 31–34 as far as they need no server, 36, 42, 57 (the old app) · Requirements: PAT-01 to PAT-08 · Decisions: ADR-0012, ADR-0013, ADR-0040, OD-281
Needs merged work only; runs beside A-09.

## Goal
An Android app opens in Arabic on a small phone, moves between its five tabs, keeps what it is given in an encrypted store, and holds every component the screens need.

## Plan
**Part 1: the app.** `apps/patient-app` in the pub workspace and Turborepo: layers, Riverpod, go_router, the generated Dart client, errors, connection state, the version check, Android build per ABI, signing outside the repository, CI job with the size and start-time record.
**Part 2: the store.** The encrypted store with its key in the keystore, a part per person and link so each can be erased alone, and the queue of pending writes sent once.
**Part 3: components** in `packages/shifa_ui` from the approved sheet: tab bar, turn, appointment and doctor cards, the whole turn, paper row, person switcher and chips, option, days and times, code cells, notice, status marks, empty state, loading, switch and checkbox, offline strip, avatar, the new glyphs; the three type tokens; the two signature animations with a still picture.

Tests written first: the store read back after a cold start and unreadable without its key; one part erased and the rest intact; a pending write sent once after two reconnects; goldens in RTL at three text sizes, light and dark; 48 dp and TalkBack labels for each component; APK size under 30 MB per ABI.
Estimated hand-written lines: ~8,500 (above ADR-0032 by the owner's choice, OD-281).

## From A-11b-01
Boards `A11bSheetComponents`, `A11bSystem`, the frame of `A11bHome`.

## Stopped at
Not started.

## Notes for the next session
Check on the day which Rive and encrypted drift packages support the pinned Flutter. The tokens reach the design system only through the repository (ADR-0040). No fake patient screens are merged: a tab without its slice says it is not there yet and the app is not distributed.
