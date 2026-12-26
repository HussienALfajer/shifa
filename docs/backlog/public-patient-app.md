# Backlog: public site, online booking and patient app

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · Signing in to a second patient account on one browser replaces the cookie but leaves the first account's session alive for its thirty days. End it at the sign-in (sign-in.service.ts). · **now** · A-11a-04
- **medium** · On the web, an appointment that the clinic moved does not say its old time. The API sends movedByClinic.from since A-11b-04 and the app shows it; read it in booking-web (my-one.tsx, standing.ts). · **now** · A-11a-05
- **medium** · `ShifaTextField` has no copy and paste toolbar or selection handles, so a patient cannot paste or correct text by touch in the app's forms. Draw one in Arabic and add it. · Before the patient app is published · 0.4-08
- **medium** · The patient app's key store (store_key.dart, flutter_secure_storage) has no on-device test, and iOS will need first_unlock_this_device and the store excluded from backups. · The real-phone run before the store release (Android); when an iOS build is added · 0.3-S1e
- **medium** · owner question · Links to the clinic's page open in the browser, not the patient app: the site must serve /.well-known/assetlinks.json with the applicationId and the signing key's fingerprint, which wait for OD-285. · When OD-285 is settled, before the app is distributed · A-11b-05
- **medium** · Removing a doctor's shift from the weekly hours stops today's turns only at the patient app's next read, and patients are told nothing, unlike a leave or a closure (OD-297). · When the weekly hours' save is next touched · A-11b-05
- **low** · `ShifaTextField` lets the phone's keyboard learn what is typed (names, phones): it does not set `enableIMEPersonalizedLearning` or `enableSuggestions`. · When ShifaTextField is next touched · audit 0.4
- **low** · owner question · The map file of Syria must be cut by hand and put on the host (MAP_TILES_PATH, docs/process/map-tiles.md); until then a clinic's public page shows its address in words. · At the first deployment of the public site · A-11a-02
- **low** · A doctor whose verification was stopped is told to write to Shifa's team, with no number or address on the page. supportPhone exists now (app-config.ts): show it there. · When the verification page is next touched · A-11a-03
- **low** · Declined and unanswered booking requests stay under «القادمة» until their day; put them with the past ones once the patient has seen them. · When «مواعيدي» is next changed · A-11a-05
- **low** · Drawn in the patient app but not in the API: the room's floor in the live turn, the free review's condition, the number and time on a day off, the phone's usual name; «لم يحضر» has no look of its own. · When the patient app's contracts are next changed · A-11b-05
- **low** · The five-minute lock of «ملفي» measures time away by the phone's clock, so whoever holds the unlocked phone can set it back a few minutes and open the file. Use elapsedRealtime. · When file_lock.dart or PhoneLock.kt is next touched · A-11b-06
- **low** · With two clinics of the same name, one of them not answering, a paper that the other took back stays in the patient's list until it is opened: unavailable names clinics without an id. · When patient-papers.ts is next changed · A-11b-06
- **low** · «احجز المراجعة» on a paper opens the search instead of that doctor's booking; the paper needs the doctor's address and slug. · When patient-papers.ts is next changed · A-11b-06
- **low** · The patient's list of papers does not say when a paper was cancelled, nor since when a clinic sees the health answers; both are drawn. · When patient-papers.ts is next changed · A-11b-06
