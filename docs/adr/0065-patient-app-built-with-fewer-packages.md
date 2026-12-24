# ADR-0065: The patient app draws its own animations and generates only its client and words

Status: Accepted · Date: 2026-12-24 · Deciders: Claude under the owner's delegation (reversible) · Relates to: amends [ADR-0012](0012-flutter-patient-app.md) (Rive, freezed, riverpod_lint, sentry_flutter), [ADR-0013](0013-api-contract-openapi-zod.md), OD-286

## Context
ADR-0012 listed libraries before the app existed. Building the shell (slice A-11b-02) on Flutter 3.50 with a budget of 30 MB per ABI and phones of 2–3 GB showed that four of them cost more than they bring. The approved drawings of the two signature animations («تم الحجز» and «حان دورك») are our own jasmine and arch, drawn by code on the canvas.

## Decision
- **No Rive.** The two signature animations are drawn in Flutter with our tokens (`packages/shifa_ui`), with a still picture when the phone asks for less motion.
- **No code generation in the app:** no freezed, riverpod_generator or drift tables. Models are plain classes, states are sealed classes, the store is four small tables read with SQL. Generated Dart is the API client and the words, both checked by the drift checks.
- **No riverpod_lint for now:** it is an analyzer plugin tied to its own analyzer release, and the workspace already pins one for the client's generators.
- **No sentry_flutter yet:** crash reports are added with the first distributed build, and only after a scrubber proves that no patient data leaves the phone.
- The rest of ADR-0012 stands: the layers, Riverpod 3, go_router, drift on SQLCipher, flutter_secure_storage, very_good_analysis.

## Consequences
+ A smaller app, no native animation library in each ABI, no build step before the app compiles.
+ The animations follow the tokens, light and dark, by themselves.
− A richer animation later means code, or bringing Rive back with a new decision.
− Models are written by hand; the app keeps few of its own.
− Until crash reports exist, a failure on a phone is known only when someone tells us; the app is not distributed before then.

## Alternatives considered
- Rive files for the two animations: a native library in every APK and a designer's tool outside our tokens.
- freezed for the models: a second generator in the resolution that already holds one hard pin.
