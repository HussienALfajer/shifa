import { type Surface, toothArt } from '../art/tooth.ts';
import { bridgesAt, isGone, record } from '../dental/model.ts';
import { TopView } from '../dental/tooth-view.tsx';
import { ToothCard } from '../mouth/tooth-card.tsx';
import type { Mouth } from './mouth.ts';
import type { PanelParts } from './parts.ts';

/** The chosen tooth beside its surfaces, drawn flat. */
export function FlatCard({ parts, mouth, n }: { parts: PanelParts; mouth: Mouth; n: number }) {
  const { teeth } = parts;
  const art = toothArt(n);
  const tooth = record(mouth.chart, n);
  const units = bridgesAt(mouth.chart, n).map((b) => ({ layer: b.bridge.layer, role: b.role }));
  return (
    <ToothCard
      chart={mouth.chart}
      n={n}
      surfaces={teeth.surfaces}
      lens={() => undefined}
      picture={
        <svg className="lens" viewBox="-70 -70 140 140" direction="ltr" aria-hidden="true">
          <TopView
            art={art}
            tooth={tooth}
            units={units}
            picked={isGone(tooth) ? [] : teeth.surfaces}
            onSurface={(s: Surface) => {
              teeth.pick(s);
            }}
          />
        </svg>
      }
      onPick={teeth.pick}
      onPickAll={teeth.pickAll}
      onExplain={null}
    />
  );
}
