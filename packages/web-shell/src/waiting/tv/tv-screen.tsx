// The waiting-room screen's picture (spec A-05 criteria 17, 45; drawing A05Tv, 1920×1080 and
// 1280×720, approved 2026-12-01): the top line (clinic and branch, the polling dot, the date, the
// clock), a TvColumn per doctor or room (paged by four every 10 s, I24), the last calls with the
// page, the corner badge when a read failed (G21), «لا دوام الآن» with the next shift (G23), the
// call as the player keeps it (`voice/`, A-10-04), the sound on the top line and «اختبار» (I9). Dark always; the whole picture scales
// by one unit to the window and moves a few pixels every three minutes against burn-in (I25).
// Numbers and labels only: the state carries nothing of a patient.
import type { ScreenState } from '@shifa/contracts';
import { cn, TvColumn } from '@shifa/ui';
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { useWakeLock } from '../../wake-lock.ts';
import { clockOf, useWaitingText } from '../public-frame.tsx';
import { TvCheckIn } from './tv-check-in.tsx';
import { burnIn, isQuiet, pageCount, pageOf, scaleFor, stripCalls, TV_RULES } from './tv-model.ts';
import { TvCallFlash, TvSound, TvTapBar } from './tv-sound.tsx';
import type { VoiceView } from './voice/engine.ts';

/** The corner badge's inline start: 12 TV units, as the drawing. */
const CORNER: CSSProperties = { insetInlineStart: 'calc(var(--tv-unit) * 12)' };

/** The columns' end beside «وصلت؟»: 6 units, as `A11bTv`. */
const BESIDE: CSSProperties = { paddingInlineEnd: 'calc(var(--tv-unit) * 6)' };

function useWindowScale(): number {
  const read = () => scaleFor(window.innerWidth, window.innerHeight);
  const [scale, setScale] = useState(read);
  useEffect(() => {
    const onResize = () => {
      setScale(read());
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, []);
  return scale;
}

/** Counts up every `ms` while mounted. */
function useStep(ms: number): number {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setStep((s) => s + 1);
    }, ms);
    return () => {
      clearInterval(timer);
    };
  }, [ms]);
  return step;
}

/** The frame every TV view sits in: scaled, shifted against burn-in, dark. */
export function TvFrame({ children, label }: { children: ReactNode; label: string }) {
  const scale = useWindowScale();
  const shift = burnIn(useStep(TV_RULES.burnInMs));
  return (
    <main
      data-slot="tv-screen"
      aria-label={label}
      className="tv relative flex h-dvh w-full flex-col overflow-hidden bg-bg-app font-ui text-text-default"
      style={
        {
          '--tv-scale': String(scale),
          transform: `translate(${String(shift.x)}px, ${String(shift.y)}px)`,
        } as CSSProperties
      }
    >
      <h1 className="sr-only">{label}</h1>
      {children}
    </main>
  );
}

/** The middle of the screen: a title, a line, and what follows (pairing, no shift, waiting). */
export function TvMiddle({
  title,
  text,
  children,
}: {
  title: string;
  text?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center tv-gap-6 tv-p-12 text-center">
      <h1 className="m-0 tv-text-18 font-bold">{title}</h1>
      {text !== undefined && <p className="m-0 tv-max-w-320 tv-text-11 text-text-muted">{text}</p>}
      {children}
    </div>
  );
}

/** The clock of the state's zone, moving with this device's clock from the state's `now`. */
function useServerClock(state: ScreenState): { time: string; date: string } {
  const offset = useRef(0);
  const received = useRef('');
  if (received.current !== state.now) {
    received.current = state.now;
    offset.current = Date.parse(state.now) - Date.now();
  }
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  const at = Date.now() + offset.current;
  const date = new Intl.DateTimeFormat('ar-SY-u-nu-latn', {
    timeZone: state.timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(at);
  return { time: clockOf(at, state.timeZone), date };
}

export interface TvScreenProps {
  state: ScreenState;
  /** The dot «تحديث كل 15 ث». */
  polling: boolean;
  /** The last read failed: the corner badge with the time of the numbers shown. */
  failed: boolean;
  test: boolean;
  /** The calls in their order and the sound (A-10-04). */
  voice: VoiceView;
}

export function TvScreen({ state, polling, failed, test, voice }: TvScreenProps) {
  useWakeLock();
  const t = useWaitingText();
  const clock = useServerClock(state);
  const page = useStep(TV_RULES.pageMs);
  const pages = pageCount(state.columns);
  const shown = pageOf(state.columns, page);
  const zone = state.timeZone;

  const checkIn =
    state.checkIn === null ? null : <TvCheckIn checkIn={state.checkIn} failed={failed} />;
  const quiet = isQuiet(state);
  return (
    <TvFrame label={t('tvRegion')}>
      <div className="flex items-center tv-gap-6 border-b border-border-default tv-px-12 tv-py-5 tv-text-10 font-semibold">
        <span>
          {state.clinicName} · {state.branchName}
        </span>
        <span className="flex-1" />
        {polling && (
          <span
            data-slot="tv-polling"
            role="img"
            aria-label={t('tvPolling', { count: TV_RULES.pollMs / 1000 })}
            className="inline-block tv-h-3 tv-w-3 rounded-full bg-status-warning-solid"
          />
        )}
        <TvSound sound={voice.sound} failed={failed} timeZone={zone} />
        <span>{clock.date}</span>
        <span dir="ltr" className="tv-text-14 font-bold tabular-nums">
          {clock.time}
        </span>
      </div>

      {quiet ? (
        // Who comes before the first shift arrives by the same code (A-11b-06).
        <div className="flex min-h-0 flex-1">
          <TvMiddle
            title={t('tvNoShiftTitle')}
            text={
              state.nextShift
                ? t('tvNextShift', {
                    time: clockOf(state.nextShift.startsAt, zone),
                    label: state.nextShift.label,
                  })
                : t('tvNoShiftToday')
            }
          />
          {checkIn}
        </div>
      ) : (
        <>
          <div className="flex min-h-0 flex-1">
            <div
              style={checkIn === null ? undefined : BESIDE}
              className="grid min-h-0 min-w-0 flex-1 auto-cols-fr grid-flow-col tv-gap-6 tv-px-12 tv-py-5"
            >
              {shown.map((c, i) => (
                <TvColumn
                  // A column's place on the page is its identity; labels may repeat.
                  key={`${String(i)}-${c.label}`}
                  room={c.label}
                  // A screen that shows doctors is labelled with their name already.
                  doctor={c.doctorName === c.label ? undefined : (c.doctorName ?? undefined)}
                  now={c.nowNumber}
                  nowLabel={
                    c.state === 'before' && c.startsAt !== null
                      ? t('tvStarts', { time: clockOf(c.startsAt, zone) })
                      : undefined
                  }
                  next={c.next}
                  delay={
                    c.delayMinutes !== null && c.delayMinutes > 0
                      ? t('tvDelay', { count: c.delayMinutes })
                      : undefined
                  }
                  waiting={c.waitingCount}
                  quiet={c.state !== 'live' && c.nowNumber === null}
                />
              ))}
            </div>
            {checkIn}
          </div>
          {!voice.tap && (
            <div
              data-slot="tv-last-calls"
              className="flex items-center tv-gap-8 border-t border-border-default bg-bg-surface tv-px-12 tv-py-5 tv-text-12"
            >
              <span className="tv-text-10 text-text-muted">{t('tvLastCalls')}</span>
              {stripCalls(state).map((c) => (
                <span
                  key={c.callId}
                  className="inline-flex items-center tv-gap-2 font-semibold tabular-nums"
                >
                  <b className="tv-text-14">{c.ticketNumber}</b>
                  <span>← {c.label}</span>
                </span>
              ))}
              <span className="flex-1" />
              {pages > 1 && (
                <span className="tv-text-10 text-text-muted">
                  {t('tvPage', { page: (page % pages) + 1, pages })}
                </span>
              )}
            </div>
          )}
        </>
      )}
      {voice.tap && <TvTapBar />}

      {failed && (
        <span
          data-slot="tv-offline"
          role="status"
          style={CORNER}
          className={cn(
            'absolute z-10 inline-flex items-center rounded-full border border-status-warning-border bg-status-warning-bg tv-px-6 tv-py-2 tv-text-9 font-semibold text-status-warning-fg',
            // Above the last calls, or above the taller bar that asks for a press.
            voice.tap ? 'tv-bottom-36' : 'tv-bottom-24',
          )}
        >
          {t('tvOffline', { time: clockOf(state.now, zone) })}
        </span>
      )}

      <TvCallFlash calls={voice} />
      {test && <TvTest label={t('tvTest')} />}
    </TvFrame>
  );
}

/** «اختبار» across the screen (I9), as the flash looks. */
export function TvTest({ label }: { label: string }) {
  return (
    <div
      data-slot="tv-test"
      role="status"
      className="absolute inset-0 z-20 flex items-center justify-center bg-brand-primary tv-frame-4 tv-text-112 font-bold text-brand-on-primary"
    >
      {label}
    </div>
  );
}
