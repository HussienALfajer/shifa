// The first line of the screen: what is being done, on what, and what was just recorded.
import type { ReactNode } from 'react';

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
      {explain ? null : (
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
