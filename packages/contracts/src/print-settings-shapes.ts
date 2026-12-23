// «هوية العيادة والطباعة» as the API answers it (spec A-08 criteria 28, 29, 51; slice A-08-02), apart
// from the routes because a 409 `stale` carries it whole (errors.ts).
import { z } from 'zod';

export const PRINT_RULES = {
  /** As long as a clinic's own name, which stands here before the first save. */
  nameMax: 200,
  secondLineMax: 120,
  footerMax: 300,
  /** Millimetres left empty on paper printed beforehand (400 `top_range`, `bottom_range`). */
  topMin: 20,
  topMax: 60,
  bottomMin: 0,
  bottomMax: 40,
  specialtyMax: 80,
  licenceMax: 40,
} as const;

/** The branch's own words; null takes the clinic's. Address and phones are always the branch's. */
export const BranchPrint = z
  .object({
    id: z.uuid(),
    name: z.string(),
    secondLine: z.string().nullable(),
    footer: z.string().nullable(),
  })
  .meta({ id: 'BranchPrint' });
export type BranchPrint = z.infer<typeof BranchPrint>;

/** The picture itself is `GET /clinic/print-settings/logo`. */
export const PrintLogo = z
  .object({ fileId: z.uuid(), width: z.int().min(1), height: z.int().min(1) })
  .meta({ id: 'PrintLogo' });
export type PrintLogo = z.infer<typeof PrintLogo>;

export const Branding = z
  .object({
    printedName: z.string(),
    secondLine: z.string().nullable(),
    footer: z.string().nullable(),
    showAddress: z.boolean(),
    showPhones: z.boolean(),
    logo: PrintLogo.nullable(),
  })
  .meta({ id: 'Branding' });
export type Branding = z.infer<typeof Branding>;

export const PrintPaper = z.enum(['a5', 'a4']).meta({ id: 'PrintPaper' });
/** `preprinted`: the system prints no header and leaves `topMm` and `bottomMm` empty. */
export const PrintHeader = z.enum(['system', 'preprinted']).meta({ id: 'PrintHeader' });
export const PrintLogoPlace = z.enum(['right', 'centre', 'none']).meta({ id: 'PrintLogoPlace' });
export const PrintTextSize = z.enum(['normal', 'large']).meta({ id: 'PrintTextSize' });

export const PrintLayout = z
  .object({
    paper: PrintPaper,
    header: PrintHeader,
    /** Kept, and not used, with the system's header. */
    topMm: z.int(),
    bottomMm: z.int(),
    logo: PrintLogoPlace,
    text: PrintTextSize,
    /** Whether the patient's file number is printed. */
    fileNumber: z.boolean(),
  })
  .meta({ id: 'PrintLayout' });
export type PrintLayout = z.infer<typeof PrintLayout>;

/** One per kind of document; a report is always A4. */
export const PrintLayouts = z
  .object({ prescription: PrintLayout, report: PrintLayout })
  .meta({ id: 'PrintLayouts' });
export type PrintLayouts = z.infer<typeof PrintLayouts>;

export const PrintSettings = z
  .object({
    branding: Branding,
    layouts: PrintLayouts,
    /** The active branches. */
    branches: z.array(BranchPrint),
    /** Of the whole page; 0 before the first save, with the defaults. */
    version: z.int().min(0),
  })
  .meta({ id: 'PrintSettings' });
export type PrintSettings = z.infer<typeof PrintSettings>;
