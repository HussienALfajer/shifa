// The flat mouth: the same records and the same presses as the solid one, for a device that is too
// weak for it (B-01a criterion 21). Each tooth from the cheek with its roots, and from above.
import { type Surface, toothArt } from '../art/tooth.ts';
import { archTeeth, bridgesAt, type Chart, isGone, record } from '../dental/model.ts';
import { CheekView, TopView } from '../dental/tooth-view.tsx';
import type { SignsOf } from '../jaw/labels.ts';
import type { View } from '../jaw/stage.ts';
import { surfaceName, toothName } from '../words.ts';
import { SignMark } from './sign.tsx';

const ROOTS = 190;
const CROWN = 100;
const TOP = 60;

export function FlatMouth({
  chart,
  view,
  signs,
  press,
}: {
  chart: Chart;
  view: Pick<View, 'chosen' | 'also' | 'picked'>;
  signs: SignsOf;
  press: (n: number, s?: Surface) => void;
}) {
  return (
    <div className="flat" dir="ltr" data-tour="stage">
      <p>
        <span>يمين المريض</span>
        <span>يسار المريض</span>
      </p>
      {[true, false].map((upper) => (
        <div key={String(upper)} className="flat-row">
          {archTeeth(chart, upper).map((n) => {
            const art = toothArt(n);
            const tooth = record(chart, n);
            const units = bridgesAt(chart, n).map((b) => ({ layer: b.bridge.layer, role: b.role }));
            const chosen = view.chosen === n || view.also.includes(n);
            const w = Math.max(art.half + 6, 44);
            // Roots point away from the bite, the chewing sides meet in the middle.
            const [from, high] = upper
              ? [-ROOTS, ROOTS + CROWN + TOP * 2 + 10]
              : [-(CROWN + TOP * 2 + 10), ROOTS + CROWN + TOP * 2 + 10];
            const top = upper ? CROWN + TOP + 5 : -(CROWN + TOP + 5);
            return (
              <div key={n} className="flat-tooth" data-chosen={chosen} style={{ flexGrow: w }}>
                <button
                  type="button"
                  className="flat-number"
                  aria-pressed={chosen}
                  aria-label={`السن ${String(n)}، ${toothName(n)}${isGone(tooth) ? '، غير موجود' : ''}`}
                  data-gone={isGone(tooth)}
                  onClick={() => {
                    press(n);
                  }}
                >
                  {n}
                </button>
                <span className="flat-signs">
                  {(signs[n] ?? []).map((s) => (
                    <SignMark key={s.sign} {...s} />
                  ))}
                </span>
                {/* biome-ignore lint/a11y/noStaticElementInteractions: the number above is its button */}
                {/* biome-ignore lint/a11y/useKeyWithClickEvents: the number above is its button */}
                <svg
                  viewBox={`${String(-w)} ${String(from)} ${String(w * 2)} ${String(high)}`}
                  aria-hidden="true"
                  onClick={() => {
                    press(n);
                  }}
                >
                  <title>{`${String(n)}، ${surfaceName(n, 'O')}`}</title>
                  <CheekView art={art} tooth={tooth} units={units} />
                  {/* biome-ignore lint/a11y/noStaticElementInteractions: the surfaces are buttons on the card */}
                  {/* biome-ignore lint/a11y/useKeyWithClickEvents: the surfaces are buttons on the card */}
                  <g
                    transform={`translate(0 ${String(top)})`}
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                  >
                    <TopView
                      art={art}
                      tooth={tooth}
                      units={units}
                      picked={chosen ? view.picked : []}
                      onSurface={(s) => {
                        press(n, s);
                      }}
                    />
                  </g>
                </svg>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
