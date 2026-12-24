// A-12-04: the clinic's full exports and their parts.
import { desc, eq, isNotNull } from 'drizzle-orm';
import { clinicExport, clinicExportPart } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';

const OWNER = fixtureId('isolation export owner');
export const EXPORT = fixtureId('isolation export');
const AT = new Date('2026-12-24T08:00:00Z');

export const exportRow = (tenantId: string) => ({
  tenantId,
  id: EXPORT,
  commandId: fixtureId('isolation export command'),
  startedBy: OWNER,
  startedAt: AT,
  withFiles: true,
  clinical: false,
  state: 'stopped' as const,
  runId: fixtureId('isolation export run'),
  queuedAt: AT,
});

export const clinicExportCase = defineIsolationCase({
  table: 'clinic_export',
  updatable: { column: 'progress_pct', value: '1' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(clinicExport).values(exportRow(tenantId));
  },
  paths: {
    'the owners’ list': (tx) =>
      tx.select().from(clinicExport).orderBy(desc(clinicExport.startedAt)),
    'one export': (tx) => tx.select().from(clinicExport).where(eq(clinicExport.id, EXPORT)),
  },
});

export const clinicExportPartCase = defineIsolationCase({
  table: 'clinic_export_part',
  updatable: { column: 'downloaded_at', value: 'now()' },
  prepare: async (ctx) => {
    for (const tenantId of ctx.tenants) {
      await ctx.inTenant(tenantId, (tx) => tx.insert(clinicExport).values(exportRow(tenantId)));
    }
  },
  seed: async (tx, tenantId) => {
    await tx.insert(clinicExportPart).values({
      tenantId,
      id: fixtureId('isolation export part'),
      exportId: EXPORT,
      n: 1,
      keyId: 'k1',
      wrappedKey: Buffer.alloc(60),
      createdAt: AT,
    });
  },
  paths: {
    'the parts of an export': (tx) =>
      tx.select().from(clinicExportPart).where(eq(clinicExportPart.exportId, EXPORT)),
    'the parts still stored': (tx) =>
      tx.select().from(clinicExportPart).where(isNotNull(clinicExportPart.wrappedKey)),
  },
});
