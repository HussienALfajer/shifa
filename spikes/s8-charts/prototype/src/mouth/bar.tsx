// The first line of the screen: what is being done, on what, and what was just recorded.
import type { ReactNode } from 'react';

/** What to do next, while nothing else has to be said. */
const WIDE_LINE = 'اضغط السن، ثم جهاته، ثم ما فيه.';
const PICKED_LINE = {
  existing: 'الآن اضغط ما في هذه الجهات: نخر أو حشوة.',
  planned: 'الآن اضغط ما تحتاجه هذه الجهات: حشوة.',
} as const;
const PHONE_LINE = {
  shut: 'اضغط السن لتسجّل عليه.',
  open: 'اختر الجهات، ثم ما فيها.',
} as const;

/** What to do next on teeth. `sheet`: whether a phone's sheet is open; undefined off a phone. */
export function teethLine(
  { surfaces, layer }: { surfaces: readonly unknown[]; layer: keyof typeof PICKED_LINE },
  over: string,
  sheet: boolean | undefined,
  readOnly = false,
): string {
  if (readOnly) return 'للقراءة فقط: اضغط سنًا لترى ما سُجّل عليه.';
  if (surfaces.length > 0) return PICKED_LINE[layer];
  if (over !== '') return over;
  return sheet === undefined ? WIDE_LINE : PHONE_LINE[sheet ? 'open' : 'shut'];
}
/** What was said last; a number being typed takes its place. */
export function Line({ typed, children }: { typed: string; children: ReactNode }) {
  return (
    <p className="line" aria-live="polite">
      {typed === '' ? children : <b dir="ltr">{`${typed}_`}</b>}
    </p>
  );
}

export function Bar({
  explain,
  gums,
  line,
  canUndo,
  tour,
  bare = false,
  onExplain,
  onGums,
  onUndo,
  onTour,
}: {
  explain: boolean;
  /** Undefined in a mouth without permanent teeth: there is nothing to measure. */
  gums: boolean | undefined;
  line: ReactNode;
  /** Undefined where nothing is recorded. */
  canUndo: boolean | undefined;
  tour: boolean;
  /** In the visit, before its explanation is drawn: the line and undo alone. */
  bare?: boolean;
  onExplain: (to: boolean) => void;
  onGums: (to: boolean) => void;
  onUndo: () => void;
  onTour: () => void;
}) {
  return (
    <div className="bar">
      {bare ? null : (
        <fieldset className="mode" aria-label="ماذا تفعل الآن" data-tour="mode">
          {[false, true].map((to) => (
            <button
              key={String(to)}
              type="button"
              aria-pressed={explain === to}
              onClick={() => {
                onExplain(to);
              }}
            >
              {to ? 'شرح للمريض' : 'تسجيل'}
            </button>
          ))}
        </fieldset>
      )}
      {explain ? (
        <p className="line hint">اسحب الرسم لتديره، وكبّره بإصبعين أو بعجلة الفأرة.</p>
      ) : (
        <>
          {gums === undefined ? null : (
            <fieldset className="pair" aria-label="الأسنان أم اللثة">
              {[false, true].map((to) => (
                <button
                  key={String(to)}
                  type="button"
                  aria-pressed={gums === to}
                  onClick={() => {
                    onGums(to);
                  }}
                >
                  {to ? 'اللثة' : 'الأسنان'}
                </button>
              ))}
            </fieldset>
          )}
          {line}
          {canUndo === undefined ? null : (
            <button
              type="button"
              className="pill"
              data-tour="undo"
              disabled={!canUndo}
              onClick={onUndo}
            >
              تراجع
            </button>
          )}
          {bare ? null : (
            <button type="button" className="pill" aria-expanded={tour} onClick={onTour}>
              كيف أستخدمها؟
            </button>
          )}
        </>
      )}
    </div>
  );
}
