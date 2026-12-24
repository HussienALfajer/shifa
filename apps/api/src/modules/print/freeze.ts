// What a document freezes when it is issued (spec A-08 criteria 9, 28–30; slice A-08-03): the
// letterhead of the branch, the layout of its kind and what its doctor is printed as, read once in
// the transaction that issues. The clinical module keeps them with the document, and a print reads
// them from there alone.
import type { Frozen, PrintLayout, SigningChoice, SigningImage } from '@shifa/contracts';
import {
  branch,
  branchBranding,
  doctorPrintProfile,
  membership,
  type PrintKindName,
  type Tx,
  tenant,
} from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { StoredFiles } from '../files/index.ts';
import { brandingRow, DEFAULT_LAYOUTS, layoutRow, layoutView } from './settings-store.ts';

/** The clinic's letterhead with the branch's own words, address and phone. */
export async function letterheadOf(
  tx: Tx,
  { tenantId, branchId }: { tenantId: string; branchId: string },
  files: StoredFiles,
): Promise<Frozen['clinic']> {
  const saved = await brandingRow(tx);
  const [clinic] = await tx
    .select({ name: tenant.name })
    .from(tenant)
    .where(eq(tenant.id, tenantId));
  const [here] = await tx
    .select({
      address: branch.address,
      phone: branch.phone,
      secondLine: branchBranding.secondLine,
      footer: branchBranding.footer,
    })
    .from(branch)
    .leftJoin(branchBranding, eq(branchBranding.branchId, branch.id))
    .where(eq(branch.id, branchId));
  if (!clinic || !here) throw new Error('a document of no clinic or branch');
  const logoId = saved?.logoFileId ?? null;
  const file = logoId === null ? undefined : (await files.named(tx, [logoId])).get(logoId);
  return {
    name: saved?.printedName ?? clinic.name,
    secondLine: here.secondLine ?? saved?.secondLine ?? null,
    footer: here.footer ?? saved?.footer ?? null,
    address: (saved?.showAddress ?? true) ? here.address : null,
    phones: (saved?.showPhones ?? true) && here.phone !== null ? [here.phone] : [],
    logo:
      file?.width && file.height
        ? { fileId: file.fileId, width: file.width, height: file.height }
        : null,
  };
}

/** The layout documents of a kind take now; version 0 before the first save. */
export async function layoutNow(
  tx: Tx,
  kind: PrintKindName,
): Promise<{ layout: PrintLayout; layoutVersion: number }> {
  const row = await layoutRow(tx, kind);
  return {
    layout: row ? layoutView(row) : DEFAULT_LAYOUTS[kind],
    layoutVersion: row?.version ?? 0,
  };
}

export interface Signer {
  readonly printed: Frozen['doctor'];
  readonly signature: SigningImage | null;
  readonly stamp: SigningImage | null;
  /** The doctor's own default (criterion 30). */
  readonly signing: SigningChoice;
}

/** The doctor as «طباعتي» has them now; the caller issues for that member alone. */
export async function signerOf(tx: Tx, memberId: string): Promise<Signer> {
  const [found] = await tx
    .select({ name: membership.displayName, profile: doctorPrintProfile })
    .from(membership)
    .leftJoin(doctorPrintProfile, eq(doctorPrintProfile.memberId, membership.id))
    .where(eq(membership.id, memberId));
  if (!found) throw new Error('a document of no doctor');
  const { name, profile } = found;
  const image = (fileId: string | null | undefined, clean: boolean | undefined) =>
    fileId ? { fileId, clean: clean ?? true } : null;
  return {
    printed: {
      title: profile?.title ?? 'dr',
      name,
      specialty: profile?.specialty ?? null,
      licence: profile?.licence ? { kind: profile.licenceKind, number: profile.licence } : null,
    },
    signature: image(profile?.signatureFileId, profile?.signatureClean),
    stamp: image(profile?.stampFileId, profile?.stampClean),
    signing: profile?.defaultSigning ?? 'hand',
  };
}
