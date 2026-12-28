// The gum of the whole mouth in two sentences, before any single pocket is shown to the patient.
import {
  better,
  type Exam,
  type SiteKey,
  summary,
  teethWithPockets,
  worse,
} from '../perio/model.ts';
import { inPlaces } from '../perio/words.ts';
import { MOST_POCKETS } from './stories.ts';
import { Pockets } from './tour.tsx';

export interface GumNews {
  measured: number;
  pockets: number;
  bled: number;
  /** Percent; undefined while it is not known of every measured place. */
  bleeding: number | undefined;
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
    bled: sums.bled,
    bleeding: sums.bleeding,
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

function change({ date, deeper, lighter }: NonNullable<GumNews['since']>): string {
  const said = [
    deeper > 0 ? `ازداد العمق ${inPlaces(deeper)}` : '',
    lighter > 0 ? `تحسّن ${inPlaces(lighter)}` : '',
  ].filter((s) => s !== '');
  return said.length === 0
    ? `لم يتغيّر عمق الجيوب كثيرًا منذ فحص ${date}.`
    : `منذ فحص ${date} ${said.join('، و')}.`;
}

/** Nothing is said of a bleeding that nobody looked for. */
function blood({ bled, bleeding }: Pick<GumNews, 'bled' | 'bleeding'>): string {
  if (bleeding === 0) return 'لم تنزف اللثة عند القياس.';
  if (bled === 0) return '';
  const where = bleeding === undefined ? inPlaces(bled) : `في ${String(bleeding)}% من المواضع`;
  return `نزفت اللثة ${where}، والنزف علامة التهاب.`;
}

export function gumWords(news: GumNews): string[] {
  const { measured, pockets, whole, since } = news;
  const found = pockets === 0 ? 'ولم نجد جيوبًا' : `ووجدنا جيوبًا حول ${teethOf(pockets)}`;
  const some = pockets > MOST_POCKETS ? ' سنعرض أهمّها.' : '';
  return [
    // Without pockets the gum may still bleed: it is not called healthy.
    `قسنا اللثة حول ${teethOf(measured)}، ${found}.${some}${whole ? '' : ' لم يكتمل الفحص بعد.'}`,
    blood(news),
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
