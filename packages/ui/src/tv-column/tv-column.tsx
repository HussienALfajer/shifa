// TvColumn «عمود الشاشة» (A-05-01), as the owner approved the sheet on 2026-12-01 ("Shifa
// Screens · Clinic web", page "Proposals", A05SheetTv): one room on the waiting-room display.
// The room (or the doctor, a branch setting), «الآن» with the number large (184 px on 1080p),
// «التالي» with the next three numbers, the delay badge, the waiting count (improvement 23);
// quiet before the shift (a dash in the muted colour and «تبدأ 11:00»).
//
// The display is always dark and read from across the hall: sizes come from the TV unit
// (`tv`, `tv-720` in styles/variants.css), so the whole screen scales as one picture. Read only:
// nothing inside takes focus; a region named by the room, its numbers read as text.
import { cn } from '../lib/cn.ts';
import { toWesternDigits } from '../lib/digits.ts';
import { TvDark } from '../lib/tv-dark.tsx';
import { useDirection } from '../providers/direction-provider.tsx';

export interface TvColumnProps {
  /** «العيادة 3»: the column's name. */
  room: string;
  /** The doctor under the room; absent when the branch shows rooms only. */
  doctor?: string | undefined;
  /** The number in the room; null or absent draws a dash. */
  now?: string | number | null | undefined;
  /** Replaces «الآن» («تبدأ 11:00»). */
  nowLabel?: string | undefined;
  /** The next numbers in order; three are shown. */
  next?: readonly (string | number)[] | undefined;
  /** «متأخر 15 د». */
  delay?: string | undefined;
  /** How many wait for this room. */
  waiting?: number | undefined;
  /** Not started yet: the number in the muted colour. */
  quiet?: boolean | undefined;
  className?: string | undefined;
}

const WORDS = {
  rtl: { now: 'الآن', next: 'التالي', waiting: (n: number) => `ينتظر ${String(n)}` },
  ltr: { now: 'Now', next: 'Next', waiting: (n: number) => `${String(n)} waiting` },
} as const;

const show = (n: string | number) => toWesternDigits(String(n));

export function TvColumn({
  room,
  doctor,
  now,
  nowLabel,
  next = [],
  delay,
  waiting,
  quiet = false,
  className,
}: TvColumnProps) {
  const words = WORDS[useDirection()];
  const shown = next.slice(0, 3);
  return (
    <TvDark>
      <section
        data-slot="tv-column"
        aria-label={room}
        className={cn(
          'tv flex min-w-0 flex-col items-center tv-gap-2 tv-rounded-6 border border-border-default bg-bg-surface tv-px-6 tv-py-5 text-center font-ui text-text-default',
          className,
        )}
      >
        <span className="tv-text-16 leading-heading font-bold">{room}</span>
        {doctor !== undefined && doctor !== '' && (
          <span className="tv-text-10 text-text-muted">{doctor}</span>
        )}
        <span className="tv-text-10 text-text-muted">{nowLabel ?? words.now}</span>
        <span
          data-slot="tv-now"
          className={cn(
            'tv-text-46 leading-none font-bold tabular-nums',
            quiet && 'text-text-muted',
          )}
        >
          {now === null || now === undefined ? '—' : show(now)}
        </span>
        {shown.length > 0 && (
          <>
            <span className="tv-text-10 text-text-muted">{words.next}</span>
            <span
              data-slot="tv-next"
              className="flex tv-gap-6 tv-text-20 font-semibold tabular-nums"
            >
              {shown.map((n, i) => (
                // The same number never waits twice in one room.
                <span key={`${String(n)}-${String(i)}`}>{show(n)}</span>
              ))}
            </span>
          </>
        )}
        {delay !== undefined && delay !== '' && (
          <span className="inline-flex items-center rounded-full border border-status-warning-border bg-status-warning-bg tv-px-5 tv-py-1.5 tv-text-10 font-semibold text-status-warning-fg">
            {delay}
          </span>
        )}
        {waiting !== undefined && (
          <span className="mt-auto tv-text-10 text-text-muted">{words.waiting(waiting)}</span>
        )}
      </section>
    </TvDark>
  );
}
