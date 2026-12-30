// What a patient said of a plan from the app, in one line (slice B-02-05; design/screens/dental-plans/
// answers): «قبلت الخطة كلها: 5 علاجات», «قبل والدها 2 من 4، ورفض 2», «تراجعت عن «جسر»، ولها موعد».
import type { PlanAnswersKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { addDays, dayIn, fullDate, wallClock } from '../appointments/time.ts';
import type { PlanWords } from '../clinical/plans/place.ts';
import { listed } from '../clinical/teeth/text.ts';
import type { AppAnswer } from './data.ts';

export type AnswersText = (key: PlanAnswersKey, values?: Record<string, unknown>) => string;

export function useAnswersText(): AnswersText {
  const { t } = useTranslation('planAnswers');
  return (key, values) => t(key, values ?? {});
}

/** A piece of left-to-right text inside an Arabic sentence. */
const ltr = (value: string): string => `\u2066${value}\u2069`;

export const sexOf = ({ patient }: AppAnswer) => (patient.sex === 'female' ? 'f' : 'm');
export const nameOf = (text: AnswersText, { patient }: AppAnswer) =>
  patient.name ?? text('nameHidden');

export interface Clock {
  readonly zone: string;
  readonly now: number;
}
/** «اليوم 08:12», «أمس 21:05», «غدًا 10:00», «05/12/2026 الساعة 10:00». */
export function momentOf(text: AnswersText, at: string, { zone, now }: Clock): string {
  const [day, today] = [dayIn(at, zone), dayIn(now, zone)];
  const time = ltr(wallClock(at, zone));
  if (day === today) return text('whenToday', { time });
  if (day === addDays(today, -1)) return text('whenYesterday', { time });
  if (day === addDays(today, 1)) return text('whenTomorrow', { time });
  return text('whenOn', { date: fullDate(day), time });
}

/** «قبلت 2 من 4، ورفضت 2». */
const inOneLine = (text: AnswersText, parts: readonly string[]): string =>
  parts.length === 0 ? '' : parts.reduceRight((rest, first) => text('said', { first, rest }));

/** Empty when nothing of what was said is of the plan any more. */
export function saidLine(
  text: AnswersText,
  at: PlanWords['at'],
  answer: AppAnswer,
  clock: Clock,
): string {
  const { guardian, yes, no, open, asked, whole, takesBack } = answer;
  const sex = sexOf(answer);
  // Who said it: a child's father or mother, whose verb is theirs.
  const by = guardian === null ? sex : guardian.relation === 'mother' ? 'f' : 'm';
  const who = guardian === null ? '' : ` ${text(`kin_${guardian.relation}`, { sex })}`;
  // Of a treatment without a tooth the list does not say where.
  const nameIt = ({ name, teeth }: AppAnswer['yes'][number]) =>
    listed([name, teeth.length === 0 ? '' : at({ teeth, area: null })]);
  if (takesBack !== null) {
    const [one, ...more] = [...no, ...open];
    // The list does not say which of several the appointment is of.
    const first =
      one !== undefined && more.length === 0
        ? text('tookBack', { by, who, what: nameIt(one) })
        : text('tookBackSome', { by, who });
    const when = momentOf(text, takesBack.startsAt, clock);
    return listed([first, text('stillBooked', { sex, when })]);
  }
  if (whole) return text('whole', { by, who, treatments: text('treatments', { count: asked }) });
  if (yes.length === 0 && open.length === 0 && no.length > 0 && no.length >= asked)
    return text('refusedAll', { by, who });
  // The rest of the plan was answered before, or not yet: «1 من 4» would read as three without a yes.
  if (yes.length + no.length + open.length < asked) {
    const what = (of: AppAnswer['yes']) => {
      const [one, ...more] = of;
      return one !== undefined && more.length === 0
        ? `«${nameIt(one)}»`
        : text('someTreatments', { count: of.length });
    };
    const said = (
      [
        ['acceptedThese', yes],
        ['refusedThese', no],
        ['thinksThese', open],
      ] as const
    ).filter(([, of]) => of.length > 0);
    return inOneLine(
      text,
      said.map(([key, of], i) => text(key, { by, who: i === 0 ? who : '', what: what(of) })),
    );
  }
  const parts: string[] = [];
  if (yes.length > 0) parts.push(text('accepted', { by, who, count: yes.length, asked }));
  if (no.length > 0) {
    const count = no.length;
    parts.push(
      parts.length === 0
        ? text('refusedOf', { by, who, count, asked })
        : text('refused', { by, count }),
    );
  }
  if (open.length > 0) {
    const count = open.length;
    parts.push(
      parts.length === 0
        ? text('thinksOf', { by, who, count, asked })
        : text('thinks', { by, count }),
    );
  }
  return inOneLine(text, parts);
}
