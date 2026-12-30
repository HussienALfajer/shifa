// A consent to treatment on paper (spec B-02c criteria 5, 8, 9, 10; slice B-02-09; approved drawings
// `view`, `view-withdrawn`, `consent-paper`): what will be done and to which teeth, the text the patient
// read under its headings, the dentist's own line, the statement, and who signed it. Printed empty it is
// signed by hand. All of it is frozen at the issue; only the mark of one taken back or cancelled is
// not. Paragraphs go on over pages as a report's do (`pages-script.ts`).
import type {
  ConsentPaper,
  ConsentSigner,
  ConsentTreatment,
  PageData,
  PageImages,
} from '@shifa/contracts';
import { doctorName, footOf, headOf, paperClass, picture, type Sheet } from './parts.ts';
import { across, mark } from './patient.ts';
import { paragraphs } from './report.ts';
import { ageText, bdi, dayText, KIND_TEXT, ltr, momentText, prose } from './text.ts';
import { AREA_TEXT, toothText } from './tooth-words.ts';

const WORDS = {
  cancelled: 'ملغاة · لا تغطي أي علاج',
  across: 'ملغاة',
  goesOn: 'تابع الموافقة',
} as const;

const RELATIONS: Readonly<Record<NonNullable<ConsentSigner['relation']>, string>> = {
  father: 'الأب',
  mother: 'الأم',
  guardian: 'الولي أو الوصي',
  spouse: 'الزوج أو الزوجة',
  child: 'الابن أو الابنة',
  sibling: 'الأخ أو الأخت',
  relative: 'قريب',
};
const REASONS: Readonly<Record<NonNullable<ConsentSigner['whyNotPatient']>, string>> = {
  cannot_write: 'لا يستطيع المريض الكتابة',
  cannot_see: 'لا يرى المريض',
  too_ill: 'لا يستطيع المريض التوقيع بسبب مرضه',
  cannot_decide: 'لا يستطيع المريض أن يقرر بنفسه',
};
/** Of a refusal the patient signed, in the stead of the text's own statement. */
const REFUSES =
  'قرأت هذا النص أو قُرئ لي وفهمته، وسألت وأجابني الطبيب، ولا أوافق على هذا العلاج. أعرف أن لي أن أغيّر رأيي.';
/** The same where there is no text on the page: it was the clinic's own paper form. */
const REFUSES_UNREAD =
  'شرح لي الطبيب هذا العلاج، وسألت وأجابني، ولا أوافق عليه. أعرف أن لي أن أغيّر رأيي.';

/** «قلع بسيط. السن 18: الرحى الثالثة العلوية اليمنى». */
function treatmentText({ name, teeth, area }: ConsentTreatment): string {
  const [first] = teeth;
  const [one, several] = ['السن', 'الأسنان'];
  if (first === undefined) {
    return `${bdi(name)}.${area === null ? '' : ` ${AREA_TEXT[area]}.`}`;
  }
  const named = teeth.map((n) => `${ltr(String(n))}: ${toothText(n)}`).join('، ');
  return `${bdi(name)}. ${teeth.length === 1 ? one : several} ${named}.`;
}

const SECTIONS = [
  ['what', 'ما الذي سنفعله'],
  ['benefits', 'لماذا'],
  ['risks', 'ما قد يحدث بعده'],
  ['alternatives', 'حلول أخرى'],
  ['without', 'إن لم تفعل شيئًا'],
] as const;

/** A title stands with its first words, never alone at the end of a page. `title` is safe HTML. */
const section = (title: string, text: string, className = ''): string =>
  paragraphs(text)
    .map((p, i) =>
      i === 0
        ? `<li class="t${className}"><b>${title}</b><p>${prose(p)}</p></li>`
        : `<li${className === '' ? '' : ` class="${className.trim()}"`}><p>${prose(p)}</p></li>`,
    )
    .join('');

function sections({ text, line, how, reason }: ConsentPaper, doctor: PageData['doctor']): string {
  const said = text
    ? SECTIONS.map(([part, title]) =>
        section(title, text.parts[part], part === 'risks' ? ' risk' : ''),
      )
    : [];
  return [
    ...said,
    ...(line === null ? [] : [section(`كلمة من ${doctorName(doctor)}`, line)]),
    ...(how === 'refused' && reason !== null ? [section('ما قاله المريض', reason)] : []),
  ].join('');
}

function signs({ how, signedBy, signedOn }: ConsentPaper, drawn: string | null): string {
  const said = how === 'blank' ? null : signedBy;
  const who = said
    ? `${bdi(said.name)}${said.relation === null ? '' : ` (${RELATIONS[said.relation]})`}`
    : '';
  const day = how === 'blank' || signedOn === null ? '' : ltr(dayText(signedOn));
  const url = picture(drawn);
  const cell = (label: string, value: string) =>
    `<span>${label}:${value === '' ? '' : `<b>${value}</b>`}</span>`;
  return `<div class="signs" data-tail="before">${cell('الاسم والصلة', who)}<span>التوقيع:${
    url === null ? '' : `<img src="${url}" alt="">`
  }</span>${cell('التاريخ', day)}</div>`;
}

/** How it was signed, before whom, and which text it was. */
function about(
  { how, signedBy, signedAt, signedOn, presentName, text }: ConsentPaper,
  zone: string,
) {
  const day = signedOn === null ? '' : ltr(dayText(signedOn));
  const by = presentName === null ? '' : ` بحضور ${bdi(presentName)}`;
  const moment = signedAt === null ? day : momentText(signedAt, zone);
  const why = signedBy?.whyNotPatient ?? null;
  const source = text?.source === 'shifa' ? ' من نصوص شفا' : '';
  return [
    ...(how === 'screen' ? [`وُقّعت على الشاشة ${moment}${by}.`] : []),
    ...(how === 'paper'
      ? [`وُقّعت على الورق بتاريخ ${day}، وصورة الورقة محفوظة في ملف المريض.`]
      : []),
    ...(how === 'refused' ? [`وُقّع الرفض على الشاشة ${moment}${by}.`] : []),
    ...(why === null ? [] : [`وقّع شخص آخر: ${REASONS[why]}.`]),
    ...(text ? [`نص الموافقة: نسخة ${ltr(text.version)}${source}.`] : []),
  ].join(' ');
}

const boxed = (words: string) =>
  `<div class="taken-back">${words}<span data-next hidden> · ${WORDS.goesOn}</span></div>`;
/** What the paper says of itself at its head. */
function headMark(page: PageData, { how, signedOn }: ConsentPaper): string {
  const back = page.mark?.kind === 'withdrawn' ? page.mark.withdrawnOn : null;
  if (back !== null) return boxed(`سُحبت الموافقة في ${ltr(dayText(back))}`);
  const refused =
    how === 'refused' && signedOn !== null
      ? boxed(`رفض المريض هذا العلاج في ${ltr(dayText(signedOn))}`)
      : '';
  return refused !== '' && page.mark === null ? refused : `${refused}${mark(page, WORDS)}`;
}

export function consentSheet(
  page: PageData,
  consent: ConsentPaper,
  images: PageImages | null,
): Sheet {
  // Drawn for a whole page: the patient reads it on paper too.
  const layout = { ...page.layout, paper: 'a4' } as const;
  const { patient, number } = page;
  const { text, items, how } = consent;
  const who = [
    `المريض: <b>${bdi(patient.name)}</b>`,
    ...(layout.fileNumber ? [`ملف ${ltr(String(patient.fileNumber))}`] : []),
    ageText(patient.age),
    `رقم الموافقة ${number === null ? '—' : ltr(number)}`,
  ].join(' · ');
  const refuses = text === null ? REFUSES_UNREAD : REFUSES;
  const statement = how === 'refused' ? refuses : (text?.statement ?? null);
  return {
    paper: layout.paper,
    html: `<div class="${paperClass(layout)}">${headOf(page, layout, images?.logo ?? null)}<div class="offered consent"><h1>${
      text === null ? KIND_TEXT.dental_consent : bdi(text.title)
    }</h1></div>${headMark(page, consent)}<div class="offered consent"><p>${who}</p>${items
      .map((i) => `<p data-first><b>${treatmentText(i)}</b></p>`)
      .join(
        '',
      )}</div><ol class="lines words consent">${sections(consent, page.doctor)}</ol><div class="end words"><span data-goes-on>&nbsp;</span></div>${
      statement === null
        ? ''
        : `<p class="states" data-tail="before"><b>${prose(statement)}</b></p>`
    }${signs(consent, images?.signature ?? null)}<p class="made" data-tail="before">${about(consent, page.timeZone)}</p><span class="space"></span>${footOf(page.clinic, layout)}${across(page, WORDS.across)}</div>`,
  };
}
