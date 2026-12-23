// Isolation cases of the A-08-02 tables of drugs: `clinic_drug` (archived, never deleted) and
// `doctor_drug_favourite`. The same ids in both clinics: unique within a clinic only.
import { and, eq, isNull } from 'drizzle-orm';
import { clinicDrug, doctorDrugFavourite } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf, prepareMemberships } from './parents.ts';

const ACTOR = fixtureId('isolation drug author');
const DRUG = fixtureId('isolation clinic drug');
const FAVOURITE = fixtureId('isolation drug favourite');
const AT = new Date('2026-12-23T08:00:00Z');

const drugRow = (tenantId: string) => ({
  tenantId,
  id: DRUG,
  name: 'شراب تجريبي',
  strength: '100 mL',
  form: 'syrup',
  matchKey: 'شراب تجريبي|100 ml',
  addedBy: ACTOR,
  addedAt: AT,
  updatedBy: ACTOR,
  updatedAt: AT,
});

async function prepareFavourite(ctx: PrepareContext): Promise<void> {
  await prepareMemberships(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(clinicDrug).values(drugRow(tenantId)));
  }
}

export const clinicDrugCase = defineIsolationCase({
  table: 'clinic_drug',
  updatable: { column: 'version', value: '2' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(clinicDrug).values(drugRow(tenantId));
  },
  paths: {
    'a drug by id': (tx) => tx.select().from(clinicDrug).where(eq(clinicDrug.id, DRUG)),
    'the clinic’s drugs': (tx) =>
      tx.select().from(clinicDrug).where(isNull(clinicDrug.archivedAt)).orderBy(clinicDrug.addedAt),
    'the drug a new one repeats': (tx) =>
      tx
        .select()
        .from(clinicDrug)
        .where(and(eq(clinicDrug.matchKey, 'شراب تجريبي|100 ml'), eq(clinicDrug.form, 'syrup'))),
  },
});

export const doctorDrugFavouriteCase = defineIsolationCase({
  table: 'doctor_drug_favourite',
  prepare: prepareFavourite,
  updatable: { column: 'updated_at', value: '2026-12-23T09:00:00Z' },
  seed: async (tx, tenantId) => {
    await tx.insert(doctorDrugFavourite).values({
      tenantId,
      id: FAVOURITE,
      memberId: parentsOf(tenantId).membership,
      source: 'clinic',
      clinicDrugId: DRUG,
      createdAt: AT,
      updatedAt: AT,
    });
  },
  paths: {
    'a doctor’s favourites': (tx) =>
      tx.select().from(doctorDrugFavourite).where(eq(doctorDrugFavourite.id, FAVOURITE)),
  },
});
