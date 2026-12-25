# Releasing the patient app

Status: current · Spec: [A-11b](../specs/patient-app/A-11b-patient-app.md) criteria 6, 32, 34, 35 · Decisions: [ADR-0012](../adr/0012-flutter-patient-app.md), [ADR-0065](../adr/0065-patient-app-built-with-fewer-packages.md), OD-285 · Slice: [A-11b-06](../slices/A-11b-06-ui-file-and-clinic.md)

One signed build goes to Google Play and, as an APK, to our own site. Nothing has been handed out yet.

## Before the first one (the owner)
1. **The identity.** `applicationId` is `app.shifa.patient` until the owner says otherwise (OD-285). After the first publication it never changes.
2. **The key.** The owner makes it on their own computer and keeps two copies, one away from that computer; without it no update can ever be sent:
   `keytool -genkeypair -v -keystore shifa-patient.jks -alias shifa-patient -keyalg RSA -keysize 4096 -validity 10000`
   Beside it a properties file with `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Neither enters the repository, a chat or a CI log (ADR-0026).
3. **The Play account**, and the app registered in it; from 2027 Android phones ask that APKs outside Play come from a registered developer too.
4. **The legal review** of the privacy text, and `/delete-account` answering at the site's public address: the listing names it.
5. **Criterion 32 on a real phone:** a cold start within 2.5 s on a cheap phone with 2 to 3 GB of memory. CI's emulator writes a time down; it proves nothing about such a phone.

## Build
On a computer that has the key:

```
export SHIFA_ANDROID_SIGNING=/path/outside/the/repository/signing.properties
cd apps/patient-app
node ../../scripts/dart.mjs flutter build appbundle --release --dart-define=SHIFA_API_URL=… --dart-define=SHIFA_SITE_URL=…
node ../../scripts/dart.mjs flutter build apk --release --split-per-abi --dart-define=SHIFA_API_URL=… --dart-define=SHIFA_SITE_URL=…
```

The bundle is Play's; the APKs are for the site, with the SHA-256 of each beside its link. A release without the two addresses stops at its start, and one without a key is not built. Play signs what it hands out with its own key: to let one phone move between Play and the site, upload our key to Play App Signing at the first publication.

## After it
- Set `PATIENT_APP_LATEST`, `PATIENT_APP_URL` (the clinics' QR says it) and `PATIENT_APP_SINCE`, the day from which papers appear by themselves; raise `PATIENT_APP_OLDEST` only when an older app must stop.
- The clinics' issued papers need the [PDF service](pdf-service.md): without it a phone waits for the file.

## The listing
The Arabic words are in `apps/patient-app/store/ar/`: the title (at most 30 characters), the short description (80) and the full one (4,000), checked by `test/store_listing_test.dart`. Pictures come from `SHIFA_PICTURES` (synthetic people only). What Play asks in its data form, from what the app does:

| Question | Answer |
|---|---|
| Collected, tied to the account | Phone number; names, birth dates and sex of the person and the family they add; appointments; the health answers they write; the phone's model |
| Shared | With the clinics the person books at or is linked to; health answers only with a clinic they switch on |
| For advertising, or sold | Nothing |
| In transit | Encrypted; the app refuses clear text |
| Deletion | In the app, and at `/delete-account` without it: 14 days, then the account is erased; the clinics keep their own records |
| Health app declaration | Appointments and the person's own medical papers; no diagnosis, no emergency service |

Play's own forms change: read them again on the day.
