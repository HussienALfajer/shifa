// The rows of «هوية العيادة والطباعة» (slice A-08-02) and the page made of them, in the caller's
// transaction. Without a row a clinic prints with its own name and the drawings' defaults
// (criterion 51, gap 12).
import type { PrintLayout, PrintLayouts, PrintSettings } from '@shifa/contracts';
import {
  branch,
  branchBranding,
  clinicBranding,
  type PrintKindName,
  printLayout,
  type Tx,
  tenant,
} from '@shifa/db';
import { asc, desc, eq, isNull, sql } from 'drizzle-orm';
import type { StoredFiles } from '../files/index.ts';

export type BrandingRow = typeof clinicBranding.$inferSelect;
export type LayoutRow = typeof printLayout.$inferSelect;

export const LAYOUT_KINDS = ['prescription', 'report'] as const satisfies readonly PrintKindName[];

const DEFAULT_LAYOUT: PrintLayout = {
  paper: 'a5',
  header: 'system',
  topMm: 35,
  bottomMm: 20,
  logo: 'right',
  text: 'normal',
  fileNumber: true,
};
export const DEFAULT_LAYOUTS: PrintLayouts = {
  prescription: DEFAULT_LAYOUT,
  report: { ...DEFAULT_LAYOUT, paper: 'a4' },
};

/** The clinic's saves run one at a time until commit, the first one too. */
export async function lockPrintSettings(tx: Tx, tenantId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('print_settings'), hashtext(${tenantId}))`,
  );
}

export async function brandingRow(tx: Tx): Promise<BrandingRow | null> {
  const [row] = await tx.select().from(clinicBranding);
  return row ?? null;
}

/** The layout of a kind that documents take now; null before the first save. */
export async function layoutRow(tx: Tx, kind: PrintKindName): Promise<LayoutRow | null> {
  const [row] = await tx
    .select()
    .from(printLayout)
    .where(eq(printLayout.kind, kind))
    .orderBy(desc(printLayout.version))
    .limit(1);
  return row ?? null;
}

export const layoutView = ({
  paper,
  header,
  topMm,
  bottomMm,
  logo,
  textSize,
  fileNumber,
}: LayoutRow) => ({
  paper,
  header,
  topMm,
  bottomMm,
  logo,
  text: textSize,
  fileNumber,
});

/** The page as it is now, over one read of its rows. */
export async function printSettings(
  tx: Tx,
  tenantId: string,
  files: StoredFiles,
): Promise<PrintSettings> {
  const saved = await brandingRow(tx);
  const prescription = await layoutRow(tx, 'prescription');
  const report = await layoutRow(tx, 'report');
  const branches = await tx
    .select({
      id: branch.id,
      name: branch.name,
      secondLine: branchBranding.secondLine,
      footer: branchBranding.footer,
    })
    .from(branch)
    .leftJoin(branchBranding, eq(branchBranding.branchId, branch.id))
    .where(isNull(branch.archivedAt))
    .orderBy(asc(branch.createdAt), asc(branch.id));
  const [clinic] = await tx
    .select({ name: tenant.name })
    .from(tenant)
    .where(eq(tenant.id, tenantId));
  const logoId = saved?.logoFileId ?? null;
  const file = logoId === null ? undefined : (await files.named(tx, [logoId])).get(logoId);
  const logo =
    file?.width && file.height
      ? { fileId: file.fileId, width: file.width, height: file.height }
      : null;
  return {
    branding: {
      printedName: saved?.printedName ?? clinic?.name ?? '',
      secondLine: saved?.secondLine ?? null,
      footer: saved?.footer ?? null,
      showAddress: saved?.showAddress ?? true,
      showPhones: saved?.showPhones ?? true,
      logo,
    },
    layouts: {
      prescription: prescription ? layoutView(prescription) : DEFAULT_LAYOUTS.prescription,
      report: report ? layoutView(report) : DEFAULT_LAYOUTS.report,
    },
    branches,
    version: saved?.version ?? 0,
  };
}

/** The page's fields by their names in `changedFields`. */
export function fieldsOf({
  branding: { logo, ...texts },
  layouts,
  branches,
}: Pick<PrintSettings, 'branding' | 'layouts'> & {
  branches: readonly { id: string; secondLine: string | null; footer: string | null }[];
}): Map<string, string> {
  const fields = new Map<string, string>();
  const put = (path: string, values: object) => {
    for (const [key, value] of Object.entries(values)) {
      fields.set(`${path}.${key}`, JSON.stringify(value));
    }
  };
  put('branding', { ...texts, logo: logo?.fileId ?? null });
  for (const kind of LAYOUT_KINDS) put(`layouts.${kind}`, layouts[kind]);
  for (const { id, secondLine, footer } of branches) put(`branches.${id}`, { secondLine, footer });
  return fields;
}

/** Which fields of `after` differ from `before`. */
export const changedFields = (
  before: ReadonlyMap<string, string>,
  after: ReadonlyMap<string, string>,
) => [...after].filter(([key, value]) => before.get(key) !== value).map(([key]) => key);
