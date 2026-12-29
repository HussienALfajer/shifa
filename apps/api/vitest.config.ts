import { availableParallelism } from 'node:os';
import { dbTestProject } from '@shifa/db/vitest.db.config';
import { defineConfig } from 'vitest/config';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';
import { BalancedSequencer } from './vitest.sequencer.ts';

// Tests that never reach PostgreSQL run without Docker; the rest use the @shifa/db harness.
const unit = [
  'test/config.test.ts',
  'test/config-host-env.test.ts',
  'test/config-identity.test.ts',
  'test/config-storage.test.ts',
  'test/config-pdf.test.ts',
  'test/files/inspect.test.ts',
  'test/files/sharing.test.ts',
  'test/logging.test.ts',
  'test/logging-sanitise.test.ts',
  'test/framework-errors.test.ts',
  'test/access/access-check.test.ts',
  'test/access/guard.test.ts',
  'test/access/principal.test.ts',
  'test/access/test-support.test.ts',
  'test/architecture/module-imports.test.ts',
  'test/architecture/shards.test.ts',
  'test/contract/contract-check.test.ts',
  'test/contract/binary.test.ts',
  'test/contract/validation.test.ts',
  'test/contract/openapi.test.ts',
  'test/contract/hardening.test.ts',
  'test/telemetry/scrub.test.ts',
  'test/telemetry/telemetry-config.test.ts',
  'test/telemetry/scrub-review.test.ts',
  'test/telemetry/scrub-security.test.ts',
  'test/telemetry/error-config.test.ts',
  'test/telemetry/test-route.test.ts',
  'test/telemetry/error-transport.test.ts',
  'test/telemetry/stack-strict.test.ts',
  'test/obs-smoke-parse.test.ts',
  'test/identity/password-rules.test.ts',
  'test/identity/ip-key.test.ts',
  'test/telemetry/sampler.test.ts',
  'test/access/principal-schema.test.ts',
  'test/access/support-principal.test.ts',
  'test/architecture/raw-routes.test.ts',
  'test/contract/openapi-meta-schema.test.ts',
  'test/entitlements/resolve.test.ts',
  'test/entitlements/catalogue.test.ts',
  'test/entitlements/cache.test.ts',
  'test/flags/evaluate.test.ts',
  'test/flags/cache.test.ts',
  'test/flags/catalogue.test.ts',
  'test/settings/resolve.test.ts',
  'test/settings/catalogue.test.ts',
  'test/patients/birth.test.ts',
  'test/scheduling/zone.test.ts',
  'test/scheduling/resolve.test.ts',
  'test/realtime/realtime-infra.test.ts',
  'test/config-realtime.test.ts',
  'test/config-realtime-review.test.ts',
  'test/queue/ticket-token.test.ts',
  'test/offline/offline-age.test.ts',
  'test/patients/chart-hash.test.ts',
  'test/billing/rate-rules.test.ts',
  'test/billing/session-rules.test.ts',
  'test/billing/credit-shares.test.ts',
  'test/billing/offline-credit.test.ts',
  'test/billing/refunds-model.test.ts',
  'test/billing/refunds-use.test.ts',
  'test/clinical/age.test.ts',
  'test/clinical/diagnosis-search.test.ts',
  'test/clinical/plan-words.test.ts',
  'test/public-page/fees.test.ts',
  'test/public-page/online-times.test.ts',
  'test/public-page/map-tiles.test.ts',
  'test/doctor-verification/paper-image.test.ts',
  'test/config-whatsapp.test.ts',
  'test/messaging/fixture-replay.test.ts',
  'test/messaging/gateway.test.ts',
  'test/messaging/timing.test.ts',
  'test/config-push.test.ts',
  'test/verification/proof-code.test.ts',
  'test/reports/periods.test.ts',
  'test/reports/rate-series.test.ts',
  'test/reports/turns.test.ts',
  'test/reports/report-writer.test.ts',
  'test/reports/statement-math.test.ts',
];

// Telemetry integration tests opt in to the SDK: their setup file installs the http and pg
// instrumentations before the database harness (or anything else) loads those modules.
const telemetry = [
  'test/telemetry/tracing.test.ts',
  'test/telemetry/metrics.test.ts',
  'test/telemetry/db-metrics.test.ts',
  'test/telemetry/log-correlation.test.ts',
  'test/telemetry/telemetry-leak.test.ts',
  'test/telemetry/tracestate-leak.test.ts',
  'test/telemetry/error-reporting.test.ts',
  'test/telemetry/error-frames.test.ts',
  'test/telemetry/sampling.test.ts',
  'test/telemetry/request-id-export.test.ts',
  'test/telemetry/identity-leak.test.ts',
  // A-03-02 security review L2: with the SDK set up first, the leak test sees query spans too.
  'test/telemetry/patients-leak.test.ts',
  // A-03-03 review 5: search terms, with query spans recorded.
  'test/telemetry/patients-search-leak.test.ts',
  // A-07-02: a visit's note, with query spans recorded.
  'test/telemetry/clinical-leak.test.ts',
  // A-08-03: a prescription's drugs, texts and reasons, with query spans recorded.
  'test/telemetry/prescription-leak.test.ts',
  // A-11a-02: a doctor's name, licence and papers, the platform's notes and a page's address.
  'test/telemetry/verification-leak.test.ts',
  // A-08-05: a report's fields and a plan bundle's parts, with query spans recorded.
  'test/telemetry/report-leak.test.ts',
  // A-07-08: a file's name, text, link and the storage keys.
  'test/telemetry/files-leak.test.ts',
  // A-05-07: a ticket's token, with the http and pg instrumentations recording.
  'test/telemetry/ticket-redaction.test.ts',
  // A-09-02: phone numbers, messages, codes, QR values and the gateway's keys.
  'test/telemetry/messaging-leak.test.ts',
  // Setup links, second factors, team corrections, bookings, the calendar, custom field values and
  // a visit's summary, with query spans recorded: a leak test always belongs in this list.
  'test/telemetry/mfa-link-leak.test.ts',
  'test/telemetry/team-corrections-leak.test.ts',
  'test/telemetry/appointments-leak.test.ts',
  'test/telemetry/appointments-lifecycle-leak.test.ts',
  'test/telemetry/calendar-leak.test.ts',
  'test/telemetry/field-values-leak.test.ts',
  'test/telemetry/release-leak.test.ts',
  // B-01-02: the dental chart's items, words and reasons.
  'test/telemetry/teeth-leak.test.ts',
  // B-02-02: a dental plan's words, treatments, prices, names and signature.
  'test/telemetry/dental-plans-leak.test.ts',
];

// The identity tests sign in up to 30 times per case, and every attempt verifies a scrypt hash on
// purpose (criterion 6): on a loaded runner that outlasts the shared 30 s limit. Hooks get
// the same: the route matrix signs in every caller for every route in its `beforeAll` (about 20 s
// alone, past 60 s in CI beside the other files).
const IDENTITY_TEST_TIMEOUT_MS = 90_000;
const withIdentityTimeout = (project: ReturnType<typeof dbTestProject>) =>
  ({
    ...project,
    test: {
      ...project.test,
      testTimeout: IDENTITY_TEST_TIMEOUT_MS,
      hookTimeout: IDENTITY_TEST_TIMEOUT_MS,
    },
  }) as ReturnType<typeof dbTestProject>;
// Too slow for the inner loop: A-03 criterion 5's search benchmark writes 100,000 charts (about
// 70 s of one worker and load on the shared database) and also asserts no cross-clinic hit at
// that size. Only `verify fast` sets SHIFA_SKIP_SLOW_TESTS=1 (OD-195); every other run, CI's api
// parts and a plain `vitest run` included, keeps it, so the gate fails closed. A-12 criterion 7
// writes a year of 45,000 visits the same way. Their speed targets are a switch of their own
// (test/speed-limits.ts): the pull-request gate checks the answers, the nightly run the times too.
const slow = ['test/patients/search-bench.test.ts', 'test/reports/year-speed.test.ts'];
const skipSlow = process.env['SHIFA_SKIP_SLOW_TESTS'] === '1';
const db = withIdentityTimeout(
  dbTestProject({ name: 'db', exclude: [...unit, ...telemetry, ...(skipSlow ? slow : [])] }),
);
const telemetryProject = withIdentityTimeout(
  dbTestProject({ name: 'telemetry', include: telemetry }),
);

export default defineConfig({
  test: {
    // More workers only load Docker and the shared PostgreSQL: on a 32-thread computer another
    // project's database tests took as long with 12 as with 16 or 31. CI's have fewer processors.
    maxWorkers: Math.max(1, Math.min(availableParallelism() - 1, 12)),
    sequence: { sequencer: BalancedSequencer },
    projects: [
      { test: { ...TEST_LIMITS, name: 'unit', include: unit } },
      db,
      {
        ...telemetryProject,
        test: {
          ...telemetryProject.test,
          setupFiles: [
            'test/telemetry/setup.ts',
            ...[telemetryProject.test?.setupFiles ?? []].flat(),
          ],
        },
      },
    ],
  },
});
