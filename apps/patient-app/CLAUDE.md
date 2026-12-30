# patient_app

The patients' Android app (spec A-11b, ADR-0012 as amended by ADR-0065). Arabic, right to left; iOS later. Nothing is handed out before the owner's key exists: `docs/process/patient-app-release.md`.

## Layout (`lib/src`)
- `app/`: start-up, the gate (`app_gate.dart`: opening, failed, update, maintenance, signed out, open), the connection, router and routes, providers.
- `api/`: the HTTP client over `api_client_dart`; `AppError` is the only error a screen sees; `ApiSignals` carries what concerns more than one screen (426, 401, the line).
- `notices/`: what a push draws and what its buttons do, in the open app or without a screen (`behind.dart`).
- `data/`: `store/` (encrypted), `pending/` (writes that wait for a connection), `config/` (oldest version, maintenance), one folder per area. Generated API models never reach a screen.
- `screens/`: one folder per tab or flow. Words come from `context.words` (`packages/i18n`, namespaces `patientApp`, `patientFile` and `patientPlan`); widgets from `shifa_ui` only, never `material.dart`.

## Rules
- **The store:** every write names a `StorePart` (account, or one link) so that signing out, a removed link and deletion erase it alone (criterion 31). The 32-byte key lives in Android's keystore; the file is opened with SQLCipher or not at all. Nothing from the server in `shared_preferences` or a plain file.
- **A write made offline** goes through `PendingQueue` with a kind and one idempotency key, and its handler in `pendingHandlersProvider`. A refusal stays until the person has seen it.
- **No patient data** in logs, exceptions, route names or parameters (ids only).
- **The medical file** (`screens/file/`, A-11b-06): every page of it goes through `MedicalPage` (the lock, and the cover over the list of open apps). A paper is shown only after its hash agrees (`app/opened_paper.dart`); what a clinic took back is erased at the next contact (`app/papers.dart`), and a 404 or 410 erases it at once. `SharedPapers.kt` clears shared files at each start.
- **The treatment plan** (`screens/file/plan/`, `app/plan_answering.dart`, B-02-06): the choices live in memory only, never in the store, and are kept for what did not change when the plan is replaced (`data/papers/plan_draft.dart`). An answer needs a connection and never goes through `PendingQueue`: after a lost answer the same `commandId` goes again; another answer is another command. Prices are shown as sent; the app only adds up, each currency alone.
- `savedAppointment` in the store: fields are only added (criterion 57).
- Time comes from `nowProvider`; days and hours are the clinic's (`core/clinic_time.dart`), never the phone's zone.
- After a change (a push, a signal, an own write) a kept answer is asked for with `again()`, not `refresh()`.
- What comes from Android or another app (a payload, a tag, a link) is read by `Push.of`, `NoticeTag` or `wayOfLink` only; a payload never holds a route.
- No fake screens.
- No code generation here (ADR-0065).

## Tests
- `test/support/app.dart` starts the whole app with a memory keystore, a fake API and a fake network; `store.dart` opens a real SQLCipher file. Screens: 200 % text, 48 dp, labels.
- `store/ar/` is the listing's text; `store_listing_test.dart` keeps it within the store's limits.
- Pictures to look at: `SHIFA_PICTURES=<folder> node ../../scripts/dart.mjs flutter test test/screens`.

## Android
- Versions of Gradle, AGP and Kotlin follow the pinned Flutter's own template: move them with `.fvmrc`. Build on JDK 21 (lint fails on 17).
- `--dart-define=SHIFA_API_URL=… --dart-define=SHIFA_SITE_URL=…`: a debug build defaults to the computer behind the emulator; a release without them stops at its start. Hosts are never committed (ADR-0026). The site's links open the app. Push needs `SHIFA_FIREBASE_APP_ID`, `_API_KEY`, `_SENDER_ID` and `_PROJECT_ID`; without them it is off.
- A release is signed by `SHIFA_ANDROID_SIGNING`, the path of a properties file outside the repository. `SHIFA_ANDROID_DEBUG_SIGNED=1` signs with the debug key: for CI and our own phones only. The `applicationId` is not settled yet (OD-285).
- CI job `patient app (Android)`: three APKs, each under 30 MB (`scripts/check-apk-size.mjs`), then five cold starts on an emulator (`scripts/check-app-start.mjs`), the only place where the keystore and the encrypted store run together. Criterion 32's 2.5 s is measured on a real phone.
- `turbo.json`: the app has no Turborepo `build` and an empty `dependsOn`: the CI job that builds the web has no Flutter.
