// Isolation cases of the A-07-08 tables: `tenant_storage` (the clinic's bucket), `upload_session`
// and `stored_file`, whose wrapped keys another clinic must never read. The same ids in both
// clinics: unique within a clinic only. Every value is invented.
import { and, eq, gte, isNull, lt } from 'drizzle-orm';
import { storedFile, tenantStorage, uploadSession } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { chartId, prepareCharts } from './patients.ts';

const ACTOR = fixtureId('isolation uploader');
export const FILE = fixtureId('isolation file');
const AT = new Date('2026-12-23T08:00:00Z');
const EXPIRES = new Date('2026-12-24T08:00:00Z');
const row = (tenantId: string) => ({
  tenantId,
  id: FILE,
  createdBy: ACTOR,
  size: 1000,
  sha256: 'ab'.repeat(32),
  nameSealed: Buffer.alloc(60, 7),
  keyId: 'k1',
  wrappedKey: Buffer.alloc(60, 9),
  createdAt: AT,
});

/** The stored file, for the cases of what uses one (A-07-09). */
export const fileRow = (tenantId: string) => ({
  ...row(tenantId),
  purpose: 'attachment' as const,
  mime: 'application/pdf' as const,
  pages: 2,
  thumbnail: false,
});

export const tenantStorageCase = defineIsolationCase({
  table: 'tenant_storage',
  updatable: { column: 'provisioned_at', value: '2026-12-23T08:00:00Z' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(tenantStorage).values({
      tenantId,
      bucket: `shifa-${tenantId}`,
      accessKeyId: `GK${'0a'.repeat(12)}`,
      keyId: 'k1',
      provisionedAt: AT,
    });
  },
  paths: { 'the clinic’s bucket': (tx) => tx.select().from(tenantStorage) },
});

export const uploadSessionCase = defineIsolationCase({
  table: 'upload_session',
  prepare: prepareCharts,
  updatable: { column: 'received', value: '1' },
  seed: async (tx, tenantId) => {
    await tx.insert(uploadSession).values({
      ...row(tenantId),
      purpose: 'attachment',
      patientId: chartId(0),
      declaredMime: 'application/pdf',
      expiresAt: EXPIRES,
    });
  },
  paths: {
    'the sender’s upload': (tx) =>
      tx
        .select()
        .from(uploadSession)
        .where(and(eq(uploadSession.id, FILE), eq(uploadSession.createdBy, ACTOR))),
    'the day’s uploads of a chart': (tx) =>
      tx
        .select()
        .from(uploadSession)
        .where(and(eq(uploadSession.patientId, chartId(0)), gte(uploadSession.createdAt, AT))),
    'uploads that expired': (tx) =>
      tx
        .select()
        .from(uploadSession)
        .where(lt(uploadSession.expiresAt, new Date('2027-01-01T00:00:00Z'))),
  },
});

export const storedFileCase = defineIsolationCase({
  table: 'stored_file',
  updatable: { column: 'claimed_at', value: '2026-12-23T08:00:00Z' },
  seed: async (tx, tenantId) => {
    await tx.insert(storedFile).values(fileRow(tenantId));
  },
  paths: {
    'a file by id': (tx) => tx.select().from(storedFile).where(eq(storedFile.id, FILE)),
    'a file nothing uses yet': (tx) =>
      tx
        .select()
        .from(storedFile)
        .where(and(eq(storedFile.id, FILE), isNull(storedFile.claimedAt))),
  },
});
