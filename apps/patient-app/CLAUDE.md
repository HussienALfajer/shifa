# patient_app

The patients' Android app (spec A-11b, ADR-0012 as amended by ADR-0065). Arabic, right to left; iOS later. Nothing is distributed before A-11b-06 is done.

## Layout (`lib/src`)
- `app/`: start-up, the gate (`app_gate.dart`: opening, failed, update, maintenance, signed out, open), the connection, router and routes, providers.
- `api/`: the HTTP client over `api_client_dart`; `AppError` is the only error a screen sees; `ApiSignals` carries what an answer says about more than its screen (426, 401, the line).
- `notices/`: what a push draws and what its buttons do, in the open app or without a screen (`behind.dart`, handed to the running app by `open_app.dart`).
- `data/`: `store/` (encrypted), `pending/` (writes that wait for a connection), `config/` (oldest version, maintenance), one folder per area with its repository and the app's own models. Generated API models never reach a screen.
- `screens/`: one folder per tab or flow. Words come from `context.words` (`packages/i18n`, namespace `patientApp`); widgets from `shifa_ui` only, never `material.dart`.

## Rules
- **The store:** every write names a `StorePart` (account, or one link) so that signing out, a removed link and deletion erase it alone (criterion 31). The 32-byte key lives in Android's keystore; the file is opened with SQLCipher or not at all. Never `shared_preferences` or a plain file for anything that came from the server.
- **A write made offline** goes through `PendingQueue` with a kind and one idempotency key, and its handler in `pendingHandlersProvider`. A refusal stays until the person has seen it.
- **No patient data** in logs, exceptions, route names or parameters (ids only).
- The store's `savedAppointment` shape is ours: a newer app must still read what an older one kept (criterion 57), so fields are only added.
- Time comes from `nowProvider`; days and hours are the clinic's (`core/clinic_time.dart`), never the phone's zone.
- After a change (a push, a signal, an own write) a kept answer is asked for with `again()`, not `refresh()`.
- What comes from Android or another app (a payload, a tag, a link) is read by `Push.of`, `NoticeTag` or `wayOfLink` only; a payload never holds a route.
- A tab without its slice says that it is not there yet. No fake screens.
- No code generation here (ADR-0065). Plain classes, sealed states.

## Tests
- `test/support/app.dart` starts the whole app with a memory keystore, a fake API and a fake network; `store.dart` opens a real SQLCipher file. A screen is checked at 200 % text, 48 dp and with labels.
- Pictures to look at: `SHIFA_PICTURES=<folder> node ../../scripts/dart.mjs flutter test test/screens`.

## Android
- Versions of Gradle, AGP and Kotlin follow the pinned Flutter's own template (`gradle_utils.dart` in the SDK): move them with `.fvmrc`. Build on JDK 21 (lint fails on 17).
- `--dart-define=SHIFA_API_URL=… --dart-define=SHIFA_SITE_URL=…`: a debug build defaults to the computer behind the emulator; a release without them stops at its start. Hosts are never committed (ADR-0026). The site's host is also the one whose links open the app (`build.gradle.kts`). Push needs `SHIFA_FIREBASE_APP_ID`, `_API_KEY`, `_SENDER_ID` and `_PROJECT_ID`; without them it is off.
- A release is signed by `SHIFA_ANDROID_SIGNING`, the path of a properties file outside the repository (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`). `SHIFA_ANDROID_DEBUG_SIGNED=1` signs with the debug key: for CI and our own phones only. The `applicationId` is settled with the owner before the first publication (OD-285).
- CI job `patient app (Android)`: three APKs, each under 30 MB (`scripts/check-apk-size.mjs`), then five cold starts on an emulator (`scripts/check-app-start.mjs`), the only place where the keystore and the encrypted store run together. The time there is a record, not the 2.5 s of criterion 32, which is measured on a real phone.
- `turbo.json`: the app has no Turborepo `build`; without the empty `dependsOn` the CI job that builds the web, which has no Flutter, would analyze every Dart package first.
