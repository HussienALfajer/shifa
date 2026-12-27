// Perio entry: numbers one after another, the cursor goes on by itself.
import { Badge, Button, Callout, SegmentedControl, ToggleChip } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { isPrimary } from '../art/tooth.ts';
import { archTeeth, type Chart, isGone, record } from '../dental/model.ts';
import { Keypad } from './keypad.tsx';
import { type Exam, type Field, keyOf, path, summary, worse } from './model.ts';
import { PerioGrid } from './perio-grid.tsx';
import { type Before, useEntry } from './use-entry.ts';
import { place } from './words.ts';

type Part = 'upper' | 'lower' | 'q1' | 'q2' | 'q3' | 'q4';
const PARTS: Readonly<Record<'arch' | 'quarter', readonly { value: Part; label: string }[]>> = {
  arch: [
    { value: 'upper', label: 'الفك العلوي' },
    { value: 'lower', label: 'الفك السفلي' },
  ],
  quarter: [
    { value: 'q1', label: 'علوي أيمن' },
    { value: 'q2', label: 'علوي أيسر' },
    { value: 'q3', label: 'سفلي أيسر' },
    { value: 'q4', label: 'سفلي أيمن' },
  ],
};
export function PerioScreen({
  chart,
  exam,
  before,
  beforeDate,
  skipped,
  wide,
  touch,
  past,
  onPast,
  onExam,
  onSkip,
}: {
  chart: Chart;
  exam: Exam;
  before: Exam;
  beforeDate: string | undefined;
  skipped: readonly number[];
  /** A whole arch fits; otherwise one quarter of the mouth. */
  wide: boolean;
  /** No keyboard at hand: the keypad is open. */
  touch: boolean;
  past: readonly Before[];
  onPast: (next: readonly Before[]) => void;
  onExam: (next: Exam) => void;
  onSkip: (n: number) => void;
}) {
  const [compare, setCompare] = useState(true);
  const [pad, setPad] = useState(touch);

  const parts = PARTS[wide ? 'arch' : 'quarter'];
  const teethOf = (p: Part): number[] => {
    const arch = archTeeth(chart, p === 'upper' || p === 'q1' || p === 'q2');
    const half = arch.length / 2;
    const own =
      p === 'q1' || p === 'q4'
        ? arch.slice(0, half)
        : p === 'q2' || p === 'q3'
          ? arch.slice(half)
          : arch;
    return own.filter((n) => !isPrimary(n));
  };
  const out = (n: number) => isGone(record(chart, n)) || skipped.includes(n);
  const wayOf = (p: Part) => path(teethOf(p).filter((n) => !out(n)));
  const whole = parts.flatMap((p) => wayOf(p.value));
  const entry = useEntry({ exam, whole, past, onPast, onExam, onSkip });
  const { at, bleedAt, field, tens, minus, resume } = entry;
  const [looked, setLooked] = useState<Part | undefined>(undefined);
  // The part on the screen is the cursor's, unless all is measured and one is only looked at.
  const now =
    parts.find((p) => at && teethOf(p.value).includes(at.n))?.value ??
    parts.find((p) => p.value === looked)?.value ??
    parts.at(-1)?.value ??
    'lower';
  const teeth = teethOf(now);
  const sums = summary(exam, whole);
  const deeper = compare ? worse(exam, before, whole) : [];
  const open = whole.filter((s) => {
    const v = exam[keyOf(s)];
    return v?.depth !== undefined && v.margin === undefined;
  });

  const onKey = (event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      entry.undo();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const control =
      event.target instanceof Element && event.target.closest('button,[role=radio],[role=tab]');
    const busy = control instanceof Element && !control.hasAttribute('data-site');
    const forward = at?.side === 'lingual' ? -1 : 1;
    if (/^\d$/.test(event.key)) entry.enter(Number(event.key));
    else if (event.key === '+') entry.setTens(!tens);
    else if (event.key === '-' && field === 'margin') entry.setMinus(!minus);
    else if (event.key === 'Enter' && !busy && resume) entry.go(resume);
    else if (event.key === 'Backspace') entry.back();
    else if (event.key === ' ' && !busy) entry.bleed();
    else if (event.key === 'ArrowRight' && !busy) entry.move(forward);
    else if (event.key === 'ArrowLeft' && !busy) entry.move(forward === 1 ? -1 : 1);
    else return;
    event.preventDefault();
    follow.current = true;
  };
  /** The keys work wherever the focus was, so it follows the cursor from the first of them. */
  const follow = useRef(false);
  const latest = useRef(onKey);
  useEffect(() => {
    latest.current = onKey;
    if (!follow.current) return;
    follow.current = false;
    document.querySelector<HTMLElement>('[data-field][aria-current]')?.focus();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      latest.current(event);
    };
    window.addEventListener('keydown', listen);
    return () => {
      window.removeEventListener('keydown', listen);
    };
  }, []);

  // The keypad does not move the focus, so the page is moved to the cursor here.
  const seen = at && keyOf(at);
  const shown = useRef(seen);
  useEffect(() => {
    if (shown.current === seen) return;
    shown.current = seen;
    document
      .querySelector<HTMLElement>('[data-field][aria-current]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [seen]);

  if (whole.length === 0) {
    return (
      <Callout tone="info" title="لا أسنان دائمة لقياسها">
        فحص اللثة للأسنان الدائمة. لا يوجد منها في هذا الفم ما يُقاس.
      </Callout>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge size="md">{`قيس ${String(sums.measured)} من ${String(sums.total)} نقطة`}</Badge>
        <Badge size="md" tone={sums.deep > 0 ? 'warning' : 'neutral'}>
          {`4 مم فأكثر: ${String(sums.deep)}`}
        </Badge>
        <Badge size="md" tone={sums.veryDeep > 0 ? 'danger' : 'neutral'}>
          {`6 مم فأكثر: ${String(sums.veryDeep)}`}
        </Badge>
        <Badge size="md">
          {sums.bleeding === undefined ? 'النزف: لم يُقس' : `النزف: ${String(sums.bleeding)}%`}
        </Badge>
        {beforeDate ? (
          <ToggleChip
            pressed={compare}
            className="ms-auto"
            onClick={() => {
              setCompare(!compare);
            }}
          >
            {`قارن بفحص ${beforeDate}`}
          </ToggleChip>
        ) : null}
      </div>
      <div className={touch ? 'perio-touch' : 'flex flex-col gap-4'}>
        <section className="flex flex-col gap-3 rounded-card border border-border-default bg-bg-surface p-3">
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              aria-label="جزء الفم"
              items={parts}
              value={now}
              onValueChange={(v) => {
                setLooked(v as Part);
                const way = wayOf(v as Part);
                entry.go(way.find((x) => exam[keyOf(x)]?.[field] === undefined) ?? way[0]);
              }}
            />
            <SegmentedControl
              aria-label="ماذا تُدخل"
              items={[
                { value: 'depth', label: 'العمق' },
                { value: 'margin', label: 'حافة اللثة' },
              ]}
              value={field}
              onValueChange={(v) => {
                entry.chooseField(v as Field);
              }}
            />
          </div>
          <PerioGrid
            chart={chart}
            exam={exam}
            before={compare ? before : {}}
            teeth={teeth}
            skipped={skipped}
            at={at}
            field={field}
            waiting={tens ? '1_' : minus ? '−' : ''}
            onSite={(site, what) => {
              entry.pick(site, what);
            }}
            onBleed={(site) => {
              entry.bleed(site);
            }}
          />
        </section>
        <section className="flex flex-col gap-3 rounded-card border border-border-default bg-bg-surface p-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-body" aria-live="polite">
              {at ? (
                <>
                  {field === 'depth' ? 'عمق ' : 'حافة اللثة '}
                  <strong className="font-semibold">{place(at)}</strong>
                </>
              ) : (
                'قيست كل النقاط. اضغط أي نقطة لتعديلها.'
              )}
            </p>
            <span className="ms-auto flex flex-wrap gap-2">
              {field === 'margin' && open.length > 0 ? (
                <Button size="sm" onClick={entry.restIsZero}>
                  {`حافة اللثة 0 في ما بقي (${String(open.length)})`}
                </Button>
              ) : null}
              {resume ? (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    entry.go(resume);
                  }}
                >
                  {`العودة إلى ${place(resume)}`}
                </Button>
              ) : null}
              {bleedAt ? (
                <ToggleChip
                  pressed={exam[keyOf(bleedAt)]?.bleeding === true}
                  onClick={() => {
                    entry.bleed();
                  }}
                >
                  {`نزف في ${place(bleedAt)}`}
                </ToggleChip>
              ) : null}
              {at ? (
                <Button
                  size="sm"
                  onClick={() => {
                    entry.skip(at.n);
                  }}
                >
                  {`تخطّي السن ${String(at.n)}`}
                </Button>
              ) : null}
              <ToggleChip
                pressed={pad}
                onClick={() => {
                  setPad(!pad);
                }}
              >
                لوحة الأرقام
              </ToggleChip>
              <Button size="sm" startIcon="rotate" disabled={!entry.canUndo} onClick={entry.undo}>
                تراجع
              </Button>
              {skipped.map((n) => (
                <Button
                  key={n}
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    entry.takeBack(n);
                  }}
                >
                  {`إعادة السن ${String(n)}`}
                </Button>
              ))}
            </span>
          </div>
          {pad ? (
            <Keypad
              field={field}
              tens={tens}
              minus={minus}
              onDigit={entry.enter}
              onTens={() => {
                entry.setTens(!tens);
              }}
              onMinus={() => {
                entry.setMinus(!minus);
              }}
              onBack={entry.back}
            />
          ) : (
            <p className="text-caption text-text-muted">
              {field === 'depth'
                ? 'اكتب الرقم وينتقل المؤشر وحده. للرقم 10 فأكثر اكتب + ثم الآحاد، مثل + ثم 2 للرقم 12.'
                : 'الرقم موجب إذا انحسرت اللثة. إذا غطّت التاج فاكتب − قبل الرقم.'}
              {' مفتاح Space يسجّل النزف في آخر نقطة قستها، ومفتاح Backspace يمسح الرقم السابق.'}
            </p>
          )}
        </section>
      </div>
      {deeper.length > 0 ? (
        <Callout
          tone="warning"
          title={`زاد العمق 2 مم أو أكثر عن الفحص السابق في ${String(deeper.length)} من النقاط`}
        >
          {deeper
            .map(
              (s) =>
                `${place(s)} (كان ${String(before[keyOf(s)]?.depth)} وصار ${String(exam[keyOf(s)]?.depth)})`,
            )
            .join('، ')}
        </Callout>
      ) : null}
    </div>
  );
}
