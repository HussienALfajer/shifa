// Registry of drift checks run by scripts/check-drift.mjs (shape documented in lib/drift.mjs).
// A new generated artefact (OpenAPI, API clients, translations, design tokens) adds one entry.
// Order matters: the API clients read the committed openapi.json, so openapi runs first.
import { apiClientDartCheck, apiClientTsCheck } from './lib/drift-api-clients.mjs';
import { appL10nCheck } from './lib/drift-app-l10n.mjs';
import { i18nCheck } from './lib/drift-i18n.mjs';
import { migrationsCheck } from './lib/drift-migrations.mjs';
import { openapiCheck } from './lib/drift-openapi.mjs';
import { tokensCheck } from './lib/drift-tokens.mjs';

export default [
  migrationsCheck({ dbDir: 'packages/db' }),
  openapiCheck(),
  apiClientTsCheck(),
  // Budget ≈ 3 × the output of 2026-11-11 (14 files, 455 lines). When a slice adds real
  // endpoints, raise it in that PR, so the growth is reviewed (an unnamed schema shows up here).
  // A-01-03 (12 routes: setup links, MFA, super-admin clinics) took it to 66 files and 2,495
  // lines; raised to about 1.5 × that. A-01-04 and A-01-05 (team, branches, clinic switcher)
  // took it to 122 files and 4,568 lines; raised to about 1.5 × that. A-02-03 (capabilities,
  // subscription, flags: 15 named schemas, 4 routes) took it to 188 files and 6,991 lines;
  // raised to about 1.5 × that, for the rest of A-02's routes. A-03-02 (charts: 10 named schemas,
  // 6 routes) took it to 285 files and 11,072 lines; raised to about 1.5 × that, for the rest of
  // A-03's routes (search, duplicates, family, custom fields, read log, merge). A-04-02 (rooms and
  // appointment types: 18 named schemas, 12 routes) took it past 16,600 lines; raised to about
  // 1.5 × that, for the rest of A-04's routes (hours, exceptions, free time, booking, lifecycle).
  // A-05-02 (today's queues, search, list, arrival, no-show, devices: 27 named schemas, 6 routes)
  // took it to 652 files and 25,726 lines; raised to about 1.5 × that, for the rest of A-05's
  // routes (order, walk-ins, calls, delay, screens, tickets, offline sync). A-06-05 (cash
  // sessions: 27 named schemas, 11 routes) took it to 1,004 files and 39,838 lines; raised to
  // about 1.3 × that, for the rest of A-06's routes (receipts, refunds, offline cash, reports).
  // A-07-05 (history, alerts, the chart's cards and timeline: 41 named schemas, 13 routes) took it
  // to 1,349 files and 53,893 lines; raised to about 1.2 × that, for the rest of A-07's routes
  // (services, signing, addenda, attachments). A-08-03 (prescriptions, templates and documents: 14
  // routes and their named schemas) took it to 1,670 files and 66,282 lines; raised to about
  // 1.1 × that, for the rest of A-08's routes (printing, reports). A-10-02 (voice packs) and
  // A-12-02 (the reports: 4 routes and their named schemas) took it to 1,874 files and 74,008 lines;
  // A-09-02 (WhatsApp numbers, phone verification, claims: 26 routes) to 1,951 files and 77,145
  // lines; A-11a-02 (verification, public page, online rules: 43 routes) to 2,137 files and
  // 84,285 lines; raised to about 1.2 × that, for the rest of A-09 to A-12. A-11a-04 (booking
  // online and the patient's account: 26 routes) took it to 2,571 files and 102,179 lines; raised
  // to about 1.1 × that, for the rest of A-11. A-11b-04 (the patient app: 60 routes and their named
  // schemas) took it to 111,260 lines; raised to about 1.1 × that. B-02-02 (dental plans, offers and
  // answers: 14 routes and their named schemas) took it to 122,826 lines; raised to about 1.1 × that,
  // for the rest of B-02's routes.
  apiClientDartCheck({ budget: { files: 3400, lines: 135000 } }),
  i18nCheck(),
  // Reads the ARB that `i18n` writes.
  appL10nCheck(),
  tokensCheck(),
];
