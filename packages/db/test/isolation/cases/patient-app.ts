// Isolation cases of what a clinic keeps for the patient app (A-11b-04). The same account, chart and
// release ids in both clinics: their rows stay apart. What the patient's own role sees:
// test/patient-app-policies.test.ts.
import { eq } from 'drizzle-orm';
import {
  appNews,
  chartLinkAttempt,
  healthSharing,
  releaseOpening,
  turnAlert,
} from '../../../src/index.ts';
import { defineIsolationCase } from '../define.ts';
import { ISOLATION_APPOINTMENT, prepareAppointments } from './appointments.ts';
import { ACCOUNT, PERSON, prepareChartsOnly } from './online-booking.ts';
import { chartId } from './patients.ts';
import { prepareRelease, RELEASE } from './releases.ts';

const AT = new Date('2026-12-25T08:00:00Z');
const LATER = new Date('2036-12-25T09:00:00Z');

export const chartLinkAttemptCase = defineIsolationCase({
  table: 'chart_link_attempt',
  prepare: prepareChartsOnly,
  updatable: { column: 'misses', value: '2' },
  seed: async (tx, tenantId) => {
    await tx.insert(chartLinkAttempt).values({
      tenantId,
      patientId: chartId(0),
      phoneHmac: 'a'.repeat(64),
      phoneTail: '123',
      accountId: ACCOUNT,
      personId: PERSON,
      misses: 1,
      mismatch: 'birth_year',
      at: AT,
    });
  },
  paths: {
    'a chart’s attempts': (tx) =>
      tx
        .select()
        .from(chartLinkAttempt)
        .where(eq(chartLinkAttempt.patientId, chartId(0))),
  },
});

export const healthSharingCase = defineIsolationCase({
  table: 'health_sharing',
  prepare: prepareChartsOnly,
  withoutPrivilege: ['delete'],
  updatable: { column: 'sent_version', value: '2' },
  seed: async (tx, tenantId) => {
    await tx.insert(healthSharing).values({
      tenantId,
      personId: PERSON,
      accountId: ACCOUNT,
      patientId: chartId(0),
      shared: true,
      said: { chronic: 'none' },
    });
  },
  paths: {
    'what an account shares': (tx) =>
      tx.select().from(healthSharing).where(eq(healthSharing.accountId, ACCOUNT)),
    'what was said of a chart': (tx) =>
      tx
        .select()
        .from(healthSharing)
        .where(eq(healthSharing.patientId, chartId(0))),
  },
});

export const turnAlertCase = defineIsolationCase({
  table: 'turn_alert',
  prepare: prepareAppointments,
  updatable: { column: 'near', value: '5' },
  seed: async (tx, tenantId) => {
    await tx.insert(turnAlert).values({
      tenantId,
      appointmentId: ISOLATION_APPOINTMENT,
      accountId: ACCOUNT,
      near: 3,
      until: LATER,
    });
  },
  paths: {
    'the alerts of an appointment': (tx) =>
      tx.select().from(turnAlert).where(eq(turnAlert.appointmentId, ISOLATION_APPOINTMENT)),
  },
});

export const releaseOpeningCase = defineIsolationCase({
  table: 'release_opening',
  prepare: prepareRelease,
  seed: async (tx, tenantId) => {
    await tx
      .insert(releaseOpening)
      .values({ tenantId, releaseId: RELEASE, version: 1, accountId: ACCOUNT, openedAt: AT });
  },
  paths: {
    'who opened a paper': (tx) =>
      tx.select().from(releaseOpening).where(eq(releaseOpening.releaseId, RELEASE)),
  },
});

export const appNewsCase = defineIsolationCase({
  table: 'app_news',
  prepare: prepareAppointments,
  updatable: { column: 'due_at', value: '2036-12-25T08:30:00Z' },
  seed: async (tx, tenantId) => {
    await tx.insert(appNews).values({
      tenantId,
      kind: 'turn_called',
      appointmentId: ISOLATION_APPOINTMENT,
      dueAt: AT,
      expiresAt: LATER,
    });
  },
  paths: {
    'the news of an appointment': (tx) =>
      tx.select().from(appNews).where(eq(appNews.appointmentId, ISOLATION_APPOINTMENT)),
  },
});
