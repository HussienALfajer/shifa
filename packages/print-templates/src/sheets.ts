// The papers without a patient: «ورقة وصفة فارغة» for an outage (spec A-08 criterion 27) and the
// measuring sheet for paper printed beforehand (criterion 52, improvement 14).
import type { BlankSheet } from '@shifa/contracts';
import { footOf, headOf, type PageOptions, pageHtml, paperClass, signature } from './parts.ts';
import { RX } from './prescription.ts';
import type { PaperSize } from './style.ts';

const RULES: Readonly<Record<PaperSize, number>> = { a5: 9, a4: 15 };
const toFill = (label: string, className: string) =>
  `<div class="${className}"><span class="k">${label}:</span><span class="rule"></span></div>`;

/** The letterhead, the doctor and lines to write on: always signed by hand; `copies` of them. */
export function blankSheetHtml(
  { clinic, doctor, layout, logo }: BlankSheet,
  options: PageOptions,
  copies = 1,
): string {
  const rules = '<div class="rule"></div>'.repeat(RULES[layout.paper]);
  const html = `<div class="${paperClass(layout)}">${headOf({ clinic, doctor }, layout, logo)}<div class="who">${[
    toFill('الاسم', 'name'),
    toFill('العمر', 'grow'),
    toFill('الجنس', 'grow'),
    toFill('التاريخ', 'more'),
  ].join('')}</div>${RX}<div class="rules">${rules}</div><span class="space"></span>${signature(
    null,
  )}${footOf(clinic, layout)}</div>`;
  const sheets = Array.from({ length: copies }, () => ({ paper: layout.paper, html }));
  return pageHtml('ورقة وصفة فارغة', sheets, options);
}

const EVERY_MM = 5;
/** To 65 mm from the top and 40 from the bottom: a little over what the settings take. */
const TOP_MARKS = 13;
const BOTTOM_MARKS = 8;

function marks(edge: 'top' | 'bottom', count: number): string {
  return Array.from({ length: count }, (_, i) => {
    const mm = EVERY_MM * (i + 1);
    const wide = mm % 10 === 0 ? 34 : 18;
    return `<span class="mk" style="${edge}:${String(mm)}mm"><i style="width:${String(wide)}mm"></i>${String(mm)} مم</span>`;
  }).join('');
}

/** Printed on the clinic's own paper, it reads off how much its header and footer take. */
export function measuringSheetHtml(paper: PaperSize, options: PageOptions): string {
  const html = `<div class="paper ${paper} ruler"><b>ورقة قياس · اطبعها على ورق عيادتك</b><span>اكتب الرقم العلوي في «اترك أعلى الورقة»، والسفلي في «اترك أسفلها».</span>${marks('top', TOP_MARKS)}${marks('bottom', BOTTOM_MARKS)}</div>`;
  return pageHtml('ورقة قياس', [{ paper, html }], options);
}
