// The platform's drug list, versions in code, oldest first (spec A-08 criteria 1, 2; OD-10; slice
// A-08-02). It started from the Ministry of Health's national list (tenth edition), which gives the
// medicines' names; the choice of about 400, their strengths, groups and Arabic are Shifa's own. A
// published version is never edited: a change adds one after it. Clinics see a version only once a
// named pharmacist's or doctor's review of it is recorded and the super admin enabled it.
import type { DrugList } from './define.ts';
import { DRUG_GROUPS_2026_1 } from './groups.ts';
import { GUT_NERVES_SKIN_2026_1 } from './v2026-1-gut-nerves-skin.ts';
import { HEART_HORMONES_2026_1 } from './v2026-1-heart-hormones.ts';
import { INFECTION_2026_1 } from './v2026-1-infection.ts';
import { PAIN_BREATHING_2026_1 } from './v2026-1-pain-breathing.ts';

export {
  DRUG_FORM_ROUTES,
  type DrugForm,
  type DrugItem,
  type DrugList,
  type DrugRoute,
} from './define.ts';
export { DRUG_GROUPS_2026_1, type DrugGroup } from './groups.ts';

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);

export const DRUGS_2026_1: DrugList = {
  version: '2026.1',
  groups: DRUG_GROUPS_2026_1,
  items: [
    ...PAIN_BREATHING_2026_1,
    ...INFECTION_2026_1,
    ...HEART_HORMONES_2026_1,
    ...GUT_NERVES_SKIN_2026_1,
  ].sort(byId),
};

/** Every published version, oldest first. */
export const PUBLISHED_DRUGS: readonly DrugList[] = [DRUGS_2026_1];
