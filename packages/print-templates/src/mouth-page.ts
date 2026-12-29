// «مخطط الأسنان» on paper (spec B-01b criterion 6; slice B-01-06; approved drawings `print-colour`,
// `print-grey`): the mouth, what the marks mean, and a list of what every tooth has, in the
// patient's words. All of it is the copy frozen at the issue. The list goes on over pages as a
// prescription's lines do (`pages-script.ts`).
import type { MouthCopy, PageData, PageImages } from '@shifa/contracts';
import { mouthSvg } from './mouth-drawing.ts';
import { footOf, headOf, paperClass, type Sheet, signature } from './parts.ts';
import { across, mark, who } from './patient.ts';
import { bdi, dayText, esc, KIND_TEXT, ltr } from './text.ts';

const WORDS = { cancelled: 'ملغى · لا يُعمل به', goesOn: 'تابع مخطط الأسنان' } as const;

const KEYS = [
  ['found', 'يحتاج علاجًا'],
  ['has', 'عولج من قبل'],
  ['plan', 'علاج مخطط له'],
  ['out', 'قلع مخطط له: إشارة على سن كامل'],
  ['gone', 'سن مقلوع: إشارة على سن فارغ'],
  ['grey', 'سن غير موجود: رمادي'],
] as const;
const LEGEND = `<ul class="keys">${KEYS.map(
  ([key, words]) =>
    `<li><i class="${key}">${key === 'out' || key === 'gone' ? '×' : ''}</i>${words}</li>`,
).join('')}</ul>`;

const item = (name: string, words: string) => `<li><b>${name}:</b> ${words}</li>`;
/** The mouth first, then the teeth that have something, from the patient's right. */
function listed({ teeth, whole }: MouthCopy): string {
  const lines = teeth
    .filter((t) => t.found.length + t.has.length + t.plan.length > 0)
    .map(({ tooth, beside, place, has, found, plan }) =>
      item(
        `${beside ? '' : `${ltr(String(tooth))}، `}${esc(place)}`,
        [...has, ...found, ...(plan.length > 0 ? [`مخطط له: ${plan.join('، ')}`] : [])]
          .map(bdi)
          .join('. '),
      ),
    );
  return [...whole.map(({ text }) => item('الفم', bdi(text))), ...lines].join('');
}

export function mouthSheet(page: PageData, copy: MouthCopy, images: PageImages | null): Sheet {
  const { layout, signing } = page;
  const list = listed(copy);
  return {
    paper: layout.paper,
    html: `<div class="${paperClass(layout)}">${headOf(page, layout, images?.logo ?? null)}${who(page, 'رقم المخطط')}${mark(page, WORDS)}<div class="teeth" data-first><h1>${KIND_TEXT.dental_chart}</h1><p>الفم في ${ltr(dayText(copy.takenOn))}</p><div class="sides"><span>يسار المريض</span><span>يمين المريض</span></div>${mouthSvg(copy.teeth)}${LEGEND}${
      list === '' ? '<p>لا شيء مسجّل على الأسنان.</p>' : ''
    }</div><ol class="lines words two">${list}</ol><div class="end words"><span data-goes-on>&nbsp;</span></div><p class="made" data-tail="before">صدرت من شفاء. تبيّن هذه الورقة ما سُجّل حتى تاريخها.</p><span class="space"></span>${signature(
      signing === 'image' ? (images ?? { signature: null, stamp: null }) : null,
    )}${footOf(page.clinic, layout)}${across(page, 'ملغى')}</div>`,
  };
}
