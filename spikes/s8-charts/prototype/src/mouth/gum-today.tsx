// The gum of the whole mouth in two sentences, before any single pocket is shown to the patient.
import {
  better,
  type Exam,
  type SiteKey,
  summary,
  teethWithPockets,
  worse,
} from '../perio/model.ts';
import { MOST_POCKETS } from './stories.ts';
import { placesOf } from './strip.tsx';
import { Pockets } from './tour.tsx';

export interface GumNews {
  measured: number;
  pockets: number;
  bleeding: number;
  /** Every place has a depth. */
  whole: boolean;
  /** Since the last exam; undefined without one. */
  since: { date: string; deeper: number; lighter: number } | undefined;
}
export function gumNews(
  exam: Exam,
  before: Exam,
  date: string | undefined,
  way: readonly SiteKey[],
): GumNews | undefined {
  const { measured, pockets } = teethWithPockets(exam, way);
  if (measured === 0) return undefined;
  const sums = summary(exam, way);
  return {
    measured,
    pockets,
    bleeding: sums.bleeding ?? 0,
    whole: sums.measured === sums.total,
    since: date
      ? {
          date,
          deeper: worse(exam, before, way).length,
          lighter: better(exam, before, way).length,
        }
      : undefined,
  };
}

/** So many teeth, as Arabic counts them. */
const teethOf = (n: number) =>
  n === 1
    ? 'سن واحد'
    : n === 2
      ? 'سنّين'
      : `${String(n)} ${n % 100 >= 3 && n % 100 <= 10 ? 'أسنان' : 'سنًا'}`;

/** «في» and so many places. */
const inPlaces = (n: number) => `في ${n === 2 ? 'موضعين' : placesOf(n)}`;
function change({ date, deeper, lighter }: NonNullable<GumNews['since']>): string {
  const said = [
    deeper > 0 ? `ازداد العمق ${inPlaces(deeper)}` : '',
    lighter > 0 ? `تحسّن ${inPlaces(lighter)}` : '',
  ].filter((s) => s !== '');
  return said.length === 0
    ? `لم يتغيّر عمق الجيوب كثيرًا منذ فحص ${date}.`
    : `منذ فحص ${date} ${said.join('، و')}.`;
}

export function gumWords({ measured, pockets, bleeding, whole, since }: GumNews): string[] {
  const found = pockets === 0 ? 'ولم نجد جيوبًا' : `ووجدنا جيوبًا حول ${teethOf(pockets)}`;
  const some = pockets > MOST_POCKETS ? ' سنعرض أهمّها.' : '';
  return [
    // Without pockets the gum may still bleed: it is not called healthy.
    `قسنا اللثة حول ${teethOf(measured)}، ${found}.${some}${whole ? '' : ' لم يكتمل الفحص بعد.'}`,
    bleeding === 0
      ? 'لم تنزف اللثة عند القياس.'
      : `نزفت اللثة في ${String(bleeding)}% من المواضع، والنزف علامة التهاب.`,
    since ? change(since) : '',
  ].filter((s) => s !== '');
}

export function GumToday({ news }: { news: GumNews }) {
  return (
    <div className="told today">
      <div aria-live="polite">
        <h2>لثتك اليوم</h2>
        {gumWords(news).map((s) => (
          <p key={s}>{s}</p>
        ))}
      </div>
      <Pockets />
    </div>
  );
}
