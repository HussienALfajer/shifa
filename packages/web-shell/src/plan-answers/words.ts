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
  if (takesBack !== null) {
    const [one, ...more] = [...no, ...open];
    // The list does not say which of several the appointment is of.
    const first =
      one !== undefined && more.length === 0
        ? text('tookBack', {
            ...{ by, who },
            // Of a treatment without a tooth the list does not say where.
            what: listed([
              one.name,
              one.teeth.length === 0 ? '' : at({ teeth: one.teeth, area: null }),
            ]),
          })
        : text('tookBackSome', { by, who });
    const when = momentOf(text, takesBack.startsAt, clock);
    return listed([first, text('stillBooked', { sex, when })]);
  }
  if (whole) return text('whole', { by, who, treatments: text('treatments', { count: asked }) });
  if (yes.length === 0 && open.length === 0 && no.length > 0 && no.length >= asked)
    return text('refusedAll', { by, who });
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
  const last = parts.pop();
  if (last === undefined) return '';
  return parts.reduceRight((rest, first) => text('said', { first, rest }), last);
}
