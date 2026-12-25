// Isolation cases of what a clinic keeps of booking online (A-11a-04). The same account books in both
// clinics: its rows stay apart. What the patient's own role sees of them: test/online-policies.test.ts.
import { eq } from 'drizzle-orm';
import { chartLink, onlineBooking, onlineChart } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { ISOLATION_APPOINTMENT, prepareAppointments } from './appointments.ts';
import { prepareBranches } from './parents.ts';
import { chartId, prepareCharts } from './patients.ts';

export const ACCOUNT = fixtureId('isolation patient account');
export const PERSON = fixtureId('isolation patient person');

export async function prepareChartsOnly(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareCharts(ctx);
}

export const onlineBookingCase = defineIsolationCase({
  table: 'online_booking',
  prepare: prepareAppointments,
  withoutPrivilege: ['delete'],
  updatable: { column: 'moves', value: '1' },
  seed: async (tx, tenantId) => {
    await tx.insert(onlineBooking).values({
      tenantId,
      appointmentId: ISOLATION_APPOINTMENT,
      accountId: ACCOUNT,
      personId: PERSON,
      forSelf: true,
      shownFee: { kind: 'at_clinic' },
      privacyVersion: 1,
    });
  },
  paths: {
    'an account’s bookings': (tx) =>
      tx.select().from(onlineBooking).where(eq(onlineBooking.accountId, ACCOUNT)),
  },
});

export const chartLinkCase = defineIsolationCase({
  table: 'chart_link',
  prepare: prepareChartsOnly,
  withoutPrivilege: ['delete'],
  updatable: { column: 'ended_at', value: '2026-12-25T10:00:00Z' },
  seed: async (tx, tenantId) => {
    await tx
      .insert(chartLink)
      .values({ tenantId, accountId: ACCOUNT, personId: PERSON, patientId: chartId(0) });
  },
  paths: {
    'the chart a person books on': (tx) =>
      tx.select().from(chartLink).where(eq(chartLink.personId, PERSON)),
    'a chart’s links': (tx) =>
      tx
        .select()
        .from(chartLink)
        .where(eq(chartLink.patientId, chartId(0))),
  },
});

export const onlineChartCase = defineIsolationCase({
  table: 'online_chart',
  prepare: prepareChartsOnly,
  withoutPrivilege: ['delete'],
  updatable: { column: 'version', value: '2' },
  seed: async (tx, tenantId) => {
    await tx.insert(onlineChart).values({ tenantId, patientId: chartId(0) });
  },
  paths: {
    'a chart made online': (tx) =>
      tx
        .select()
        .from(onlineChart)
        .where(eq(onlineChart.patientId, chartId(0))),
  },
});
