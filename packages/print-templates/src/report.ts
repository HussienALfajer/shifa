// The three reports' paper (spec A-08 criteria 19–21, 33, 47, 48; slice A-08-05), from the approved
// drawings (`A08Paper`): the title, to whom, one sentence that names the patient, the leave's days,
// then the sections the doctor wrote, each under its title. An empty one is not printed. Sections
// are laid out over pages by `pages-script.ts` as a prescription's lines are, a paragraph each.
import { daysInWords } from '@shifa/clinical-templates/report';
import type { PageData, PageImages, ReportKind } from '@shifa/contracts';
import { footOf, headOf, paperClass, type Sheet, signature } from './parts.ts';
import { across, type MarkWords, mark, who } from './patient.ts';
import { bdi, dayText, esc, KIND_TEXT, ltr, prose } from './text.ts';

type Report = NonNullable<PageData['report']>;

interface KindWords extends MarkWords {
  readonly number: string;
  /** Across a cancelled one. */
  readonly across: string;
}
const KINDS: Readonly<Record<ReportKind, KindWords>> = {
  sick_leave: {
    number: 'رقم الإجازة',
    cancelled: 'ملغاة · لا يُعمل بها',
    across: 'ملغاة',
    goesOn: 'تابع الإجازة المرضية',
  },
  medical_report: {
    number: 'رقم التقرير',
    cancelled: 'ملغى · لا يُعمل به',
    across: 'ملغى',
    goesOn: 'تابع التقرير الطبي',
  },
  referral: {
    number: 'رقم الإحالة',
    cancelled: 'ملغاة · لا يُعمل بها',
    across: 'ملغاة',
    goesOn: 'تابع رسالة الإحالة',
  },
};

/** Each section's title by its field and the kind it is in; those not here have none. */
const TITLES: Readonly<Record<ReportKind, Readonly<Record<string, string>>>> = {
  sick_leave: { reason: 'السبب', diagnosis: 'التشخيص' },
  medical_report: {
    history: 'القصة المرضية',
    findings: 'الفحص',
    diagnosis: 'التشخيص',
    recommendation: 'التوصية',
  },
  referral: {
    reason: 'سبب الإحالة',
    summary: 'ملخص الحالة',
    medications: 'الأدوية الحالية',
    allergies: 'الحساسية',
  },
};

const answerOf = ({ answers }: Report, linkId: string): string | null =>
  answers.find((a) => a.linkId === linkId)?.text ?? null;

// ---- The sentence ----

const day = (value: string) => ltr(dayText(value));

/** «راجعتني المريضة … بتاريخ …», or the clinic when the visit was another doctor's. */
function came({ patient }: PageData, visitDay: string, own: boolean): string {
  const name = `<b>${bdi(patient.name)}</b>`;
  const on = `بتاريخ ${day(visitDay)}`;
  const woman = patient.sex === 'female';
  if (own) return `${woman ? 'راجعتني المريضة' : 'راجعني المريض'} ${name} ${on}`;
  return `${woman ? 'راجعت المريضة' : 'راجع المريض'} ${name} العيادة ${on}`;
}

function sentence(page: PageData, kind: ReportKind, report: Report): string {
  const { patient } = page;
  const { visitDay, ownVisit, leave } = report;
  const woman = patient.sex === 'female';
  const name = `<b>${bdi(patient.name)}</b>`;
  if (kind === 'referral') {
    return `أحيل إليكم ${woman ? 'المريضة' : 'المريض'} ${name}، وأشكر تعاونكم.`;
  }
  if (kind === 'medical_report') {
    return visitDay === null
      ? `هذا بيان حالة ${woman ? 'المريضة' : 'المريض'} ${name}.`
      : `${came(page, visitDay, ownVisit)}، وهذا بيان ${woman ? 'حالتها' : 'حالته'}.`;
  }
  const opens =
    visitDay === null
      ? `أوصي ${woman ? 'للمريضة' : 'للمريض'} ${name}`
      : `${came(page, visitDay, ownVisit)}، وأوصي ${woman ? 'لها' : 'له'}`;
  if (leave === null) return `${opens} بإجازة مرضية.`;
  return `${opens} بإجازة مرضية مدتها ${daysInWords(leave.days)}، من ${day(leave.from)} إلى ${day(leave.to)} ضمنًا.`;
}

function leaveTable({ leave }: Report): string {
  if (leave === null) return '';
  const cells = [
    ['من', day(leave.from)],
    ['إلى (ضمنًا)', day(leave.to)],
    ['المدة', daysInWords(leave.days)],
    ['أول يوم بعد الإجازة', day(leave.firstDayAfter)],
  ] as const;
  return `<table class="leave"><tr>${cells.map(([k]) => `<th>${k}</th>`).join('')}</tr><tr>${cells
    .map(([, v]) => `<td>${v}</td>`)
    .join('')}</tr></table>`;
}

// ---- The sections ----

/** About ten lines of the paper: a longer paragraph may be split over two pages. */
const PIECE = 900;

/** A paragraph in pieces a page can take, each ending with a sentence, or with a word. */
export function pieces(paragraph: string): string[] {
  const out: string[] = [];
  let rest = paragraph;
  while (rest.length > PIECE) {
    const head = rest.slice(0, PIECE);
    const sentenceEnd = Math.max(...['. ', '؟ ', '! ', '؛ '].map((s) => head.lastIndexOf(s) + 1));
    const cut = sentenceEnd > PIECE / 2 ? sentenceEnd : head.lastIndexOf(' ');
    const at = cut > 0 ? cut : PIECE;
    out.push(rest.slice(0, at).trimEnd());
    rest = rest.slice(at).trimStart();
  }
  return [...out, rest];
}

export const paragraphs = (text: string): string[] =>
  text
    .split(/\n+/u)
    .map((p) => p.trim())
    .filter((p) => p !== '')
    .flatMap(pieces);

/** Written sections in the template's order, a title with its first words, never alone. */
function sections(kind: ReportKind, { answers }: Report): string {
  const titled = answers.flatMap(({ linkId, text }) => {
    const title = TITLES[kind][linkId];
    return title === undefined ? [] : [{ title, text }];
  });
  const closing = answers.filter((a) => a.linkId === 'closing');
  return [
    ...titled.flatMap(({ title, text }) =>
      paragraphs(text).map((p, i) =>
        i === 0
          ? `<li class="t"><b>${esc(title)}</b><p>${prose(p)}</p></li>`
          : `<li><p>${prose(p)}</p></li>`,
      ),
    ),
    ...closing.flatMap(({ text }) =>
      paragraphs(text).map((p) => `<li class="t"><p>${prose(p)}</p></li>`),
    ),
  ].join('');
}

// The space in `data-goes-on` keeps the line that says «يتبع في الصفحة 2», which is written after the
// page was measured.
export function reportSheet(
  page: PageData,
  kind: ReportKind,
  report: Report,
  images: PageImages | null,
): Sheet {
  const { layout, signing } = page;
  const words = KINDS[kind];
  const to = answerOf(report, kind === 'sick_leave' ? 'employer' : 'addressee');
  return {
    paper: layout.paper,
    html: `<div class="${paperClass(layout)}">${headOf(page, layout, images?.logo ?? null)}${who(page, words.number)}${mark(page, words)}<div class="report" data-first><h1>${KIND_TEXT[kind]}</h1>${
      to === null ? '' : `<p class="to">إلى: <b>${bdi(to)}</b></p>`
    }<p>${sentence(page, kind, report)}</p>${leaveTable(report)}</div><ol class="lines words">${sections(kind, report)}</ol><div class="end words"><span data-goes-on>&nbsp;</span></div><span class="space"></span>${signature(
      signing === 'image' ? (images ?? { signature: null, stamp: null }) : null,
    )}${footOf(page.clinic, layout)}${across(page, words.across)}</div>`,
  };
}
