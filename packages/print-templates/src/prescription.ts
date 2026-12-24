// A prescription's paper (spec A-08 criteria 23–25, 44): written for one sheet, and laid out over as
// many as it needs by `pages-script.ts`. It prints what the issue froze and nothing else: not the
// allergy check, its reasons, a phone of the patient or a price.
import type { PageData, PageImages, RxLineContent } from '@shifa/contracts';
import { footOf, headOf, paperClass, type Sheet, signature } from './parts.ts';
import {
  ageText,
  bdi,
  dayText,
  esc,
  FORM_TEXT,
  ltr,
  momentText,
  SEX_TEXT,
} from './text.ts';

const field = (label: string, value: string, className = '') =>
  `<div${className === '' ? '' : ` class="${className}"`}><span class="k">${label}:</span><b>${value}</b></div>`;

function who(page: PageData): string {
  const { patient, layout, issuedOn, number, replacesNumber, diagnosis } = page;
  return `<div class="who">${[
    field('الاسم', bdi(patient.name), 'name'),
    field('العمر', ageText(patient.age)),
    field('الجنس', SEX_TEXT[patient.sex]),
    ...(layout.fileNumber ? [field('الملف', ltr(String(patient.fileNumber)))] : []),
    field('التاريخ', ltr(dayText(issuedOn))),
    ...(number === null ? [] : [field('رقم الوصفة', ltr(number))]),
    ...(replacesNumber === null ? [] : [field('بديل عن رقم', ltr(replacesNumber))]),
  ].join('')}${
    diagnosis === null
      ? ''
      : `<div class="wide" data-first><span class="k">التشخيص:</span><b>${bdi(diagnosis)}</b></div>`
  }</div>`;
}

/** «نسخة», «ملغاة», and «تابع الوصفة» on the pages after the first. */
function mark({ mark: said, timeZone }: PageData): string {
  const goesOn = 'تابع الوصفة';
  if (said === null) return `<div class="mark" data-next hidden>${goesOn}</div>`;
  const text =
    said.kind === 'copy'
      ? `نسخة${said.printedAt === null ? '' : ` · طُبعت ${momentText(said.printedAt, timeZone)}`}`
      : `ملغاة · لا تُصرف${said.cancelledAt === null ? '' : ` · ${momentText(said.cancelledAt, timeZone)}`}`;
  return `<div class="mark">${text}<span data-next hidden> · ${goesOn}</span></div>`;
}

/** The name in the letters it was typed in, with its strength beside it in one piece. */
function drugName({ drug, freeText }: RxLineContent): string {
  if (drug === null) return `<b>${bdi(freeText?.name ?? '')}</b>`;
  const strength =
    drug.strength === null ? '' : ` <span class="nb ltr">${esc(drug.strength)}</span>`;
  const name =
    drug.nameLatin === null
      ? `<b>${bdi(drug.nameAr ?? '')}${strength}</b>`
      : `<b><bdi class="ltr" dir="ltr">${esc(drug.nameLatin)}${strength}</bdi></b>`;
  const form = FORM_TEXT[drug.form];
  return form === '' ? name : `${name} ${form}`;
}

function line(content: RxLineContent, i: number): string {
  const { quantity, note, instruction } = content;
  const count = quantity?.value ?? null;
  return `<li><span class="n">${String(i + 1)}.</span><span class="d">${drugName(content)}</span><span class="q">${
    count === null ? '' : `العدد: ${ltr(String(count))}`
  }</span><span class="s">${bdi(instruction)}</span>${
    note === null ? '' : `<span class="nt">ملاحظة: ${bdi(note)}</span>`
  }</li>`;
}

/** ℞, drawn: the font has no such letter. */
const RX =
  '<svg class="rx" viewBox="0 0 32 36" aria-hidden="true"><path d="M5 27V4h9.5a6.7 6.7 0 0 1 0 13.4H5M12 17.4 27 34M27 21 13.5 34" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/></svg>';

const ACROSS = '<div class="across"><span>ملغاة</span></div>';

export function prescriptionSheet(page: PageData, images: PageImages | null): Sheet {
  const { layout, content, signing } = page;
  const { lines, advice } = content;
  return {
    paper: layout.paper,
    html: `<div class="${paperClass(layout)}">${headOf(page, layout, images?.logo ?? null)}${who(page)}${mark(page)}${RX}<ol class="lines">${lines
      .map(line)
      .join(
        '',
      )}</ol><div class="end"><span>عدد الأدوية: ${ltr(String(lines.length))}</span><span data-goes-on>انتهت الأدوية</span></div>${
      advice === null
        ? ''
        : `<div class="advice" data-tail="before"><b>نصائح:</b><p>${bdi(advice)}</p></div>`
    }<span class="space"></span>${signature(
      signing === 'image' ? (images ?? { signature: null, stamp: null }) : null,
    )}${footOf(page.clinic, layout)}${page.mark?.kind === 'cancelled' ? ACROSS : ''}</div>`,
  };
}

export { RX };
