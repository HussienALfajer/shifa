// The first line of the screen: what is being done, on what, and what was just recorded.
import type { ReactNode } from 'react';

/** What to do next, while nothing else has to be said. */
export const WIDE_LINE = 'اضغط السن، ثم جهاته، ثم ما فيه.';
export const PICKED_LINE = {
  existing: 'الآن اضغط ما في هذه الجهات: نخر أو حشوة.',
  planned: 'الآن اضغط ما تحتاجه هذه الجهات: حشوة.',
} as const;
export const PHONE_LINE = {
  shut: 'اضغط السن لتسجّل عليه.',
  open: 'اختر الجهات، ثم ما فيها.',
} as const;

export function Bar({
  explain,
  gums,
  line,
  canUndo,
  tour,
  onExplain,
  onGums,
  onUndo,
  onTour,
}: {
  explain: boolean;
  /** Undefined in a mouth without permanent teeth: there is nothing to measure. */
  gums: boolean | undefined;
  line: ReactNode;
  canUndo: boolean;
  tour: boolean;
  onExplain: (to: boolean) => void;
  onGums: (to: boolean) => void;
  onUndo: () => void;
  onTour: () => void;
}) {
  return (
    <div className="bar">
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
          <button
            type="button"
            className="pill"
            data-tour="undo"
            disabled={!canUndo}
            onClick={onUndo}
          >
            تراجع
          </button>
          <button type="button" className="pill" aria-expanded={tour} onClick={onTour}>
            كيف أستخدمها؟
          </button>
        </>
      )}
    </div>
  );
}
