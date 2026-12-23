// Isolation cases of the A-08-02 tables of printing: the clinic's letterhead, its branches' words,
// the layouts by version and a doctor's print profile. Every value is invented.
import { desc, eq } from 'drizzle-orm';
import {
  branchBranding,
  clinicBranding,
  doctorPrintProfile,
  printLayout,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';

const ACTOR = fixtureId('isolation print author');
const LAYOUT = fixtureId('isolation print layout');
const AT = new Date('2026-12-23T08:00:00Z');

export const clinicBrandingCase = defineIsolationCase({
  table: 'clinic_branding',
  updatable: { column: 'version', value: '2' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(clinicBranding).values({
      tenantId,
      printedName: 'عيادة تجريبية',
      showAddress: true,
      showPhones: true,
      version: 1,
      updatedBy: ACTOR,
      updatedAt: AT,
    });
  },
  paths: { 'the clinic’s letterhead': (tx) => tx.select().from(clinicBranding) },
});

export const branchBrandingCase = defineIsolationCase({
  table: 'branch_branding',
  prepare: prepareBranches,
  updatable: { column: 'footer', value: 'تذييل' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx
      .insert(branchBranding)
      .values({ tenantId, branchId: parentsOf(tenantId).branch, footer: 'تذييل تجريبي' });
  },
  paths: { 'the branches’ words': (tx) => tx.select().from(branchBranding) },
});

export const printLayoutCase = defineIsolationCase({
  table: 'print_layout',
  withoutPrivilege: ['update', 'delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(printLayout).values({
      tenantId,
      id: LAYOUT,
      kind: 'prescription',
      version: 1,
      paper: 'a5',
      header: 'system',
      topMm: 35,
      bottomMm: 20,
      logo: 'right',
      textSize: 'normal',
      fileNumber: true,
      createdBy: ACTOR,
      createdAt: AT,
    });
  },
  paths: {
    'the newest version of a kind': (tx) =>
      tx
        .select()
        .from(printLayout)
        .where(eq(printLayout.kind, 'prescription'))
        .orderBy(desc(printLayout.version))
        .limit(1),
    'the version a document names': (tx) =>
      tx.select().from(printLayout).where(eq(printLayout.id, LAYOUT)),
  },
});

export const doctorPrintProfileCase = defineIsolationCase({
  table: 'doctor_print_profile',
  prepare: prepareMemberships,
  updatable: { column: 'version', value: '2' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(doctorPrintProfile).values({
      tenantId,
      memberId: parentsOf(tenantId).membership,
      title: 'dr',
      specialty: 'طب عام',
      licenceKind: 'licence',
      defaultSigning: 'hand',
      version: 1,
      updatedAt: AT,
    });
  },
  paths: { 'a doctor’s profile': (tx) => tx.select().from(doctorPrintProfile) },
});
