// The mouth as the patient gets it (slice B-01-07; design/screens/dental-chart/send-preview): two flat
// arches seen from above, on the light sheet, from the copy's own marks. The words beside them are the
// page's: every tooth here is also a button in its lists, so the picture itself takes only a pointer.
import { isUpper } from '@shifa/dental-chart';
import { toothArt } from '@shifa/tooth-art';
import { usePaints } from '../flat/paint.tsx';
import { TopView } from '../flat/tooth.tsx';
import type { Marks } from '../marks.ts';
import { placesOn } from './arch.ts';

/** A tooth of the copy, as far as it is drawn. */
export interface DrawnTooth {
  readonly tooth: number;
  readonly beside: boolean;
  readonly marks: Marks;
  /** What was found and has no shape of its own. */
  readonly dot: 'found' | 'watch' | null;
}
/** What a mark in the key says. */
export type PatientKind = 'found' | 'watch' | 'has' | 'gone' | 'plan' | 'out';

const ROOM = 62;

function Arch({
  teeth,
  upper,
  chosen,
  onTooth,
}: {
  teeth: readonly DrawnTooth[];
  upper: boolean;
  chosen: number | null;
  onTooth: (n: number) => void;
}) {
  const [defs, paint] = usePaints();
  const own = teeth.filter((t) => !t.beside && isUpper(t.tooth) === upper);
  if (own.length === 0) return null;
  const { places, w, h } = placesOn(
    own.map((t) => t.tooth),
    upper,
  );
  const top = upper ? -h - ROOM : -ROOM;
  return (
    <svg
      viewBox={`${String(-w / 2 - ROOM)} ${String(top)} ${String(w + ROOM * 2)} ${String(h + ROOM * 2)}`}
      aria-hidden="true"
    >
      {defs}
      {own.map((t, i) => {
        const at = places[i];
        if (at === undefined) return null;
        const n = t.tooth;
        return (
          // biome-ignore lint/a11y/noStaticElementInteractions: every tooth is a button of the lists beside it
          // biome-ignore lint/a11y/useKeyWithClickEvents: every tooth is a button of the lists beside it
          <g
            key={n}
            data-tooth={n}
            transform={`translate(${String(at.x)} ${String(at.y)}) rotate(${String(at.turn)})`}
            onClick={() => {
              onTooth(n);
            }}
          >
            <circle r="56" className="patient-ring" data-chosen={chosen === n ? '' : undefined} />
            <TopView art={toothArt(n)} marks={t.marks} paint={paint} />
            {t.dot === null ? null : <circle r="13" className="patient-dot" data-dot={t.dot} />}
          </g>
        );
      })}
    </svg>
  );
}

/** The two arches, the patient's right at the left of the sheet, as their dentist faces them. */
export function PatientArches({
  teeth,
  chosen,
  right,
  left,
  onTooth,
}: {
  teeth: readonly DrawnTooth[];
  chosen: number | null;
  /** «يمينك» and «يسارك». */
  right: string;
  left: string;
  onTooth: (n: number) => void;
}) {
  const shared = { teeth, chosen, onTooth };
  return (
    <div className="patient-arches" data-theme="light" dir="ltr">
      <p>
        <span dir="auto">{right}</span>
        <span dir="auto">{left}</span>
      </p>
      <Arch {...shared} upper />
      <Arch {...shared} upper={false} />
    </div>
  );
}

/** The mark of a kind, beside its words in the key and the lists. */
export const PatientMark = ({ kind }: { kind: PatientKind }) => (
  <i className="patient-mark" data-kind={kind} aria-hidden="true" />
);
