// What every issued paper says of its patient and of itself (spec A-08 criteria 23, 24, 33): the block
// under the letterhead, and the mark of a copy, a cancelled paper and a page that goes on. A field
// of the clinic is printed only when the issue froze it, which leaves sensitive ones out.
import type { PageData } from '@shifa/contracts';
import { ageText, bdi, dayText, esc, ltr, momentText, SEX_TEXT } from './text.ts';

const field = (label: string, value: string, className = '') =>
  `<div${className === '' ? '' : ` class="${className}"`}><span class="k">${label}:</span><b>${value}</b></div>`;

/** `numberLabel`: «رقم الوصفة», «رقم الإجازة». */
export function who(page: PageData, numberLabel: string): string {
  const { patient, layout, issuedOn, number, replacesNumber, diagnosis, customFields } = page;
  return `<div class="who">${[
    field('الاسم', bdi(patient.name), 'name'),
    field('العمر', ageText(patient.age)),
    field('الجنس', SEX_TEXT[patient.sex]),
    ...(layout.fileNumber ? [field('الملف', ltr(String(patient.fileNumber)))] : []),
    field('التاريخ', ltr(dayText(issuedOn))),
    ...(number === null ? [] : [field(numberLabel, ltr(number))]),
    ...(replacesNumber === null ? [] : [field('بديل عن رقم', ltr(replacesNumber))]),
    ...customFields.map(({ label, value }) => field(esc(label), bdi(value))),
  ].join('')}${
    diagnosis === null
      ? ''
      : `<div class="wide" data-first><span class="k">التشخيص:</span><b>${bdi(diagnosis)}</b></div>`
  }</div>`;
}

export interface MarkWords {
  /** «ملغاة · لا تُصرف». */
  readonly cancelled: string;
  /** «تابع الوصفة», on the pages after the first. */
  readonly goesOn: string;
}

export function mark({ mark: said, timeZone }: PageData, { cancelled, goesOn }: MarkWords): string {
  if (said === null) return `<div class="mark" data-next hidden>${goesOn}</div>`;
  const text =
    said.kind === 'copy'
      ? `نسخة${said.printedAt === null ? '' : ` · طُبعت ${momentText(said.printedAt, timeZone)}`}`
      : `${cancelled}${said.cancelledAt === null ? '' : ` · ${momentText(said.cancelledAt, timeZone)}`}`;
  return `<div class="mark">${text}<span data-next hidden> · ${goesOn}</span></div>`;
}

/** The word across a cancelled paper. */
export const across = ({ mark: said }: PageData, word: string): string =>
  said?.kind === 'cancelled' ? `<div class="across"><span>${word}</span></div>` : '';
