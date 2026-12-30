// «عرض خطة علاج» on paper (spec B-02a criterion 14; slice B-02-02; approved drawing `paper`): the
// treatments by phase with their place, count, price and discount, a total for each currency, the last
// day, and where the patient or their guardian signs. All of it is frozen at the issue. It says nothing
// of a diagnosis. The rows go on over pages as a prescription's lines do (`pages-script.ts`).
import type { Money, PageData, PageImages, PaperTreatment, PlanPaper } from '@shifa/contracts';
import { footOf, headOf, paperClass, type Sheet } from './parts.ts';
import { mark } from './patient.ts';
import { amountText, CURRENCY_SHORT } from './report-words.ts';
import { ageText, bdi, dayText, esc, KIND_TEXT, ltr } from './text.ts';
import { AREA_TEXT, bridgeWords, toothText } from './tooth-words.ts';

const WORDS = {
  cancelled: 'انتهى هذا العرض، ولا يصلح للقبول',
  goesOn: 'تابع عرض خطة العلاج',
} as const;

const ORDINALS = [
  'الأولى',
  'الثانية',
  'الثالثة',
  'الرابعة',
  'الخامسة',
  'السادسة',
  'السابعة',
  'الثامنة',
  'التاسعة',
  'العاشرة',
] as const;

/** «120 دولار», «47.50 ل.ت»: no cents where there are none. */
const money = (m: Money): string =>
  `<span class="nb">${ltr(amountText(m).replace(/\.00$/, ''))} ${CURRENCY_SHORT[m.currency]}</span>`;
const isZero = ({ minor }: Money): boolean => /^0+$/.test(minor);

/** What stands under «السن», and the words of the place under the treatment's name. */
function placeOf({ teeth, area, per }: PaperTreatment): { at: string; words: string } {
  const [first] = teeth;
  if (first === undefined) {
    // Without a record on the chart: of the whole mouth, or of a visit.
    const whole = { mouth: AREA_TEXT.mouth, visit: 'الجلسة' } as const;
    const at = per === 'mouth' || per === 'visit' ? whole[per] : '';
    return { at: area ? AREA_TEXT[area] : at, words: '' };
  }
  if (teeth.length === 1) return { at: ltr(String(first)), words: toothText(first) };
  const { from, to, place } = bridgeWords(teeth);
  return { at: `${ltr(String(from))} إلى ${ltr(String(to))}`, words: place };
}

const row = (cells: readonly string[], className = '') =>
  `<div class="row${className}">${cells.map((c) => `<div>${c}</div>`).join('')}</div>`;
const COLUMNS = ['السن', 'العلاج', 'العدد والسعر', 'الحسم', 'المبلغ'];

function treatment(item: PaperTreatment): string {
  const { name, count, unitPrice, discount, net, choice, accepted } = item;
  const { at, words } = placeOf(item);
  const said = [
    ...(accepted ? ['(قُبل من قبل)'] : []),
    ...(choice === null ? [] : [choice.recommended ? '(الخيار المقترح)' : '(خيار بديل)']),
  ];
  return row([
    at,
    `<b>${bdi(name)}</b>${said.map((s) => ` ${s}`).join('')}${words === '' ? '' : `<span>${words}</span>`}`,
    `${ltr(String(count))} × ${money(unitPrice)}`,
    isZero(discount) ? '' : money(discount),
    money(net),
  ]);
}

/** «المرحلة الأولى: العاجل»; a name that says it is a phase already is not told so twice. */
function titleOf(name: string | null, place: number): string {
  const nth = `المرحلة ${ORDINALS[place] ?? String(place + 1)}`;
  if (name === null) return nth;
  return name.startsWith('المرحلة') ? esc(name) : `${nth}: ${esc(name)}`;
}

/** A phase's title and columns stand with its first treatment: never alone at the end of a page. */
function rows({ phases, items }: PlanPaper): string {
  return phases
    .flatMap(({ name }, p) => {
      const title = titleOf(name, p);
      return items
        .filter((i) => i.phase === p)
        .map((item, i) =>
          i === 0
            ? `<li class="opens"><h2>${title}</h2>${row(COLUMNS, ' cols')}${treatment(item)}</li>`
            : `<li>${treatment(item)}</li>`,
        );
    })
    .join('');
}

function sums({ items, totals }: PlanPaper): string {
  const others = items.filter((i) => i.choice !== null && !i.choice.recommended);
  const listed = others.map((i) => `${bdi(i.name)} ${money(i.net)}`).join('، ');
  return `<div class="sums" data-tail="before">${totals
    .map(({ net }) => `<p>المجموع: <b>${money(net)}</b></p>`)
    .join('')}${
    others.length === 0
      ? ''
      : `<p>حُسب الخيار المقترح. ${others.length === 1 ? 'البديل' : 'البدائل'}: ${listed}.</p>`
  }</div>`;
}

export function offerSheet(page: PageData, offer: PlanPaper, images: PageImages | null): Sheet {
  // Its columns need the width, whatever paper the clinic's reports take.
  const layout = { ...page.layout, paper: 'a4' } as const;
  const { patient, number, issuedOn } = page;
  const about = [
    `المريض: <b>${bdi(patient.name)}</b>`,
    ...(layout.fileNumber ? [`ملف ${ltr(String(patient.fileNumber))}`] : []),
    ageText(patient.age),
    ...(number === null ? [] : [`رقم العرض ${ltr(number)}`]),
    `التاريخ ${ltr(dayText(issuedOn))}`,
  ].join(' · ');
  const until = page.mark?.kind === 'over' ? 'كان العرض صالحًا حتى' : 'العرض صالح حتى';
  return {
    paper: layout.paper,
    html: `<div class="${paperClass(layout)}">${headOf(page, layout, images?.logo ?? null)}<div class="offered"><h1>${KIND_TEXT.dental_offer}</h1><p>${about}</p></div>${mark(page, WORDS)}<div data-next hidden>${row(COLUMNS, ' cols')}</div><ol class="lines offer">${rows(offer)}</ol><div class="end words"><span data-goes-on>&nbsp;</span></div>${sums(offer)}<p class="until" data-tail="before"><b>${until} ${ltr(dayText(offer.validUntil))}.</b> ما تقبله يبقى سعره كما هو حتى تنتهي الخطة. قد يتغير العلاج إذا ظهر في السن ما لم يُعرف قبل بدئه، ويخبرك الطبيب قبلها.</p><div class="signs" data-tail="before"><span>اسم المريض أو ولي أمره:</span><span>التوقيع:</span><span>التاريخ:</span></div><span class="space"></span><p class="made">هذه الورقة عرض أسعار، وليست فاتورة ولا موافقة طبية.</p>${footOf(page.clinic, layout)}</div>`,
  };
}
