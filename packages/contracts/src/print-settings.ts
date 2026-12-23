// «هوية العيادة والطباعة» (spec A-08 criteria 28, 29, 51; slice A-08-02; the screen contract's rows):
// the owner's one page, read and saved whole over the version it was read at. Each save that
// changes a layout makes a new version of it, which documents issued from then on name.
// The logo is sent by the upload protocol (`files.ts`, purpose `logo`): the server stores what it
// decoded, never the bytes that came.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { PRINT_RULES, PrintLayouts, PrintSettings } from './print-settings-shapes.ts';

/** One line, or a few for the footer; PostgreSQL text holds no NUL character. */
const line = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((t) => !/\p{Cc}/u.test(t));
const footer = z
  .string()
  .trim()
  .min(1)
  .max(PRINT_RULES.footerMax)
  .refine((t) => !/[^\P{Cc}\n]/u.test(t));

/** What was read may be sent back: the size is the server's to know, and is not taken. */
export const PrintLogoRef = z.object({ fileId: z.uuid() }).meta({ id: 'PrintLogoRef' });

export const SaveBranding = z
  .strictObject({
    printedName: line(PRINT_RULES.nameMax),
    secondLine: line(PRINT_RULES.secondLineMax).nullable(),
    footer: footer.nullable(),
    showAddress: z.boolean(),
    showPhones: z.boolean(),
    /** The file of an upload just committed, or the logo there is. */
    logo: PrintLogoRef.nullable(),
  })
  .meta({ id: 'SaveBranding' });

export const SaveBranchPrint = z
  .object({
    id: z.uuid(),
    secondLine: line(PRINT_RULES.secondLineMax).nullable(),
    footer: footer.nullable(),
  })
  .meta({ id: 'SaveBranchPrint' });

export const SavePrintSettingsRequest = z
  .strictObject({
    expectVersion: z.int().min(0),
    branding: SaveBranding,
    layouts: PrintLayouts,
    /** Active branches of the clinic, each once; one left out stays as it is. */
    branches: z.array(SaveBranchPrint).max(200),
  })
  .refine((b) => b.layouts.report.paper === 'a4', { path: ['layouts', 'report', 'paper'] })
  .refine((b) => new Set(b.branches.map((x) => x.id)).size === b.branches.length, {
    path: ['branches'],
  })
  .meta({ id: 'SavePrintSettingsRequest' });
export type SavePrintSettingsRequest = z.infer<typeof SavePrintSettingsRequest>;

export const clinicPrintSettings = defineContract({
  operationId: 'clinicPrintSettings',
  method: 'GET',
  path: '/clinic/print-settings',
  summary: 'The clinic’s letterhead and layouts; the defaults before the first save',
  responses: { 200: PrintSettings },
});

export const clinicPrintSettingsSave = defineContract({
  operationId: 'clinicPrintSettingsSave',
  method: 'PUT',
  path: '/clinic/print-settings',
  summary: 'Save the letterhead, layouts and branches’ words over the version read',
  // 409 `stale` with `stale` (who and when), `printSettings` as they are now and `changedFields`
  // (`branding.footer`, `layouts.report.topMm`, `branches.<id>.footer`); 400 `validation_failed`
  // (`top_range`, `bottom_range`, `unknown_branch`); 404 `file_not_found` (no logo just sent).
  request: { body: SavePrintSettingsRequest },
  responses: { 200: PrintSettings, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicPrintLogo = defineContract({
  operationId: 'clinicPrintLogo',
  method: 'GET',
  path: '/clinic/print-settings/logo',
  summary: 'The saved logo',
  produces: ['image/png'],
  responses: { 200: null, 404: ErrorEnvelope, 503: ErrorEnvelope },
});
