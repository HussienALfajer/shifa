// The live sample of «هوية العيادة والطباعة» and «طباعتي» (slice A-08-08; spec A-08 criteria 29, 52, 53):
// the clinic's own letterhead around nobody. The same page the printer gets, saved or not.
import type { Schemas } from '@shifa/api-client-ts';
import { samplePage, sampleReportPage, withSpacesNamed } from '@shifa/print-templates';
import type { PageData } from '../../print/document-page.ts';
import type { PrintSettings } from './data.ts';
import type { PrintingText } from './text.ts';

type Branch = Schemas['Branch'];
export type Clinic = PageData['clinic'];

/** What a document of this branch would carry, as the server freezes it (`freeze.ts`). */
export function clinicOf(
  { branding, branches }: PrintSettings,
  branchId: string | null,
  known: readonly Branch[] | undefined,
): Clinic {
  const words = (value: string | null | undefined) => {
    const kept = value?.trim() ?? '';
    return kept === '' ? null : kept;
  };
  const own = branches.find((b) => b.id === branchId);
  const place = known?.find((b) => b.id === branchId);
  const phone = place?.phone ?? null;
  return {
    name: branding.printedName.trim(),
    secondLine: words(own?.secondLine) ?? words(branding.secondLine),
    footer: words(own?.footer) ?? words(branding.footer),
    address: branding.showAddress ? (place?.address ?? null) : null,
    phones: branding.showPhones && phone !== null ? [phone] : [],
    logo: branding.logo,
  };
}

const millimetres = (value: number | null): number => value ?? 0;
/** A field of millimetres emptied while it is typed leaves nothing for a moment. */
const whole = (layout: PageData['layout']): PageData['layout'] => ({
  ...layout,
  topMm: millimetres(layout.topMm),
  bottomMm: millimetres(layout.bottomMm),
});

/** On paper printed beforehand, what is left empty says so on the screen; nothing otherwise. */
export const spacesNamed = (
  text: PrintingText,
  html: string,
  { header, topMm, bottomMm }: PageData['layout'],
): string | undefined =>
  header === 'preprinted'
    ? withSpacesNamed(html, {
        top: text('spaceTop', { mm: String(millimetres(topMm)) }),
        bottom: text('spaceBottom', { mm: String(millimetres(bottomMm)) }),
      })
    : undefined;

export function sampleOf(
  text: PrintingText,
  clinic: Clinic,
  layout: PageData['layout'],
  today: string,
  kind: 'prescription' | 'report' = 'prescription',
): PageData {
  const make = kind === 'report' ? sampleReportPage : samplePage;
  const page = make(clinic, whole(layout), today);
  return {
    ...page,
    doctor: { ...page.doctor, name: text('sampleDoctor') },
    patient: { ...page.patient, name: text('samplePatient') },
    number: `${today.slice(0, 4)}-000000`,
  };
}
