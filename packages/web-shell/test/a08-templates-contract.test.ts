// Slice A-08-07's contract check (the screen contract's rows «قوالبي وباقاتي», «تطبيق باقة», «أدوية
// العيادة»): every answer the page tests use parses with the contract's own schema.
import {
  BundlePreview,
  ClinicDrugs,
  PlanBundles,
  PlatformRxTemplates,
  Visit,
  VisitPlan,
} from '@shifa/contracts';
import { expect, it } from 'vitest';
import {
  bundle,
  DOLO,
  MIX,
  OLD,
  PLATFORM,
  plan,
  preview,
  SHARED,
  withBundle,
} from './a08-templates-support.ts';

it('the answers parse with the contracts', () => {
  const answers: [{ parse: (v: unknown) => unknown }, unknown][] = [
    [PlanBundles, { items: [bundle(), SHARED], limit: 100 }],
    [PlatformRxTemplates, { items: [PLATFORM], listState: { state: 'live', version: '2026.1' } }],
    [BundlePreview, preview()],
    [VisitPlan, plan()],
    [Visit, withBundle()],
    [ClinicDrugs, { items: [DOLO, MIX, OLD], counts: { active: 2, archived: 1 }, next: null }],
  ];
  for (const [schema, value] of answers) expect(() => schema.parse(value)).not.toThrow();
});
