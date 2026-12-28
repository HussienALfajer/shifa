// The first line of the screen: what is being done, on what, and what was just recorded.
import { type ReactNode, useEffect, useState } from 'react';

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

/** The whole screen for the patient; the same button gives it back. */
function FullScreen() {
  const [full, setFull] = useState(document.fullscreenElement !== null);
  useEffect(() => {
    const listen = () => {
      setFull(document.fullscreenElement !== null);
    };
    document.addEventListener('fullscreenchange', listen);
    return () => {
      document.removeEventListener('fullscreenchange', listen);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, []);
  if (!document.fullscreenEnabled) return null;
  return (
    <button
      type="button"
      className="pill"
      aria-pressed={full}
      onClick={() => {
        void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen());
      }}
    >
      {full ? 'أنهِ ملء الشاشة' : 'ملء الشاشة'}
    </button>
  );
}

export function Bar({
  explain,
  gums,
  line,
  canUndo,
  tour,
  hint = 'اسحب الرسم لتديره، وكبّره بإصبعين أو بعجلة الفأرة.',
  tell,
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
  hint?: string | undefined;
  /** In the visit: one button leads to the explanation, and one leads back. */
  tell?: { now: () => void } | undefined;
  onExplain: (to: boolean) => void;
  onGums: (to: boolean) => void;
  onUndo: () => void;
  onTour: () => void;
}) {
  const bare = tell !== undefined;
  return (
    <div className="bar">
      {bare ? (
        explain ? (
          <button
            type="button"
            className="pill go"
            onClick={() => {
              onExplain(false);
            }}
          >
            رجوع إلى الزيارة
          </button>
        ) : null
      ) : (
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
        <>
          <p className="line hint">{hint}</p>
          {bare ? <FullScreen /> : null}
        </>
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
          {tell ? (
            <button type="button" className="pill" onClick={tell.now}>
              شرح للمريض
            </button>
          ) : (
            <button type="button" className="pill" aria-expanded={tour} onClick={onTour}>
              كيف أستخدمها؟
            </button>
          )}
        </>
      )}
    </div>
  );
}
