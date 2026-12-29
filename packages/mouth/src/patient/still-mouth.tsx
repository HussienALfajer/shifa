// The mouth as the patient's phone shows it (OD-335; design/screens/dental-chart/app-adult): the still
// picture of the solid mouth with the copy's marks. The words beside it are the page's: every tooth here
// is also a button in its lists, so the picture itself takes only a pointer.
import '../mouth.css';
import { useEffect, useRef, useState } from 'react';
import {
  badgesOf,
  cutsOf,
  type DrawnTooth,
  inJaw,
  type PatientKind,
  type Still,
  stillOf,
} from '../still/draw.ts';
import { type Cut, HIGH, unpacked, WIDE } from '../still/pack.ts';

const FILES = {
  permanent: {
    upper: new URL('../../../shifa_ui/assets/mouth/permanent-upper.bin', import.meta.url).href,
    lower: new URL('../../../shifa_ui/assets/mouth/permanent-lower.bin', import.meta.url).href,
  },
  mixed: {
    upper: new URL('../../../shifa_ui/assets/mouth/mixed-upper.bin', import.meta.url).href,
    lower: new URL('../../../shifa_ui/assets/mouth/mixed-lower.bin', import.meta.url).href,
  },
  primary: {
    upper: new URL('../../../shifa_ui/assets/mouth/primary-upper.bin', import.meta.url).href,
    lower: new URL('../../../shifa_ui/assets/mouth/primary-lower.bin', import.meta.url).href,
  },
} as const;
const FINE = 3;

const picture = ({ bytes }: Cut) => createImageBitmap(new Blob([bytes], { type: 'image/webp' }));

/** A picture of a place, as strong at each point as the place is. */
function faded(image: ImageBitmap, { at: [x, y, w, h] }: Cut, out: ImageBitmap, place: Cut) {
  const sheet = document.createElement('canvas');
  [sheet.width, sheet.height] = [out.width, out.height];
  const ctx = sheet.getContext('2d');
  const [left, top] = place.at;
  ctx?.drawImage(image, (x - left) * FINE, (y - top) * FINE, w * FINE, h * FINE);
  if (ctx) ctx.globalCompositeOperation = 'destination-in';
  ctx?.drawImage(out, 0, 0);
  return sheet;
}

async function draw(
  canvas: HTMLCanvasElement,
  still: Still,
  teeth: readonly DrawnTooth[],
  isStale: () => boolean,
) {
  const cuts = [{ cut: still.base, place: null }, ...cutsOf(still, teeth)];
  const pictures = await Promise.all(
    cuts.map(({ cut, place }) => Promise.all([picture(cut), place && picture(place)])),
  );
  const ctx = canvas.getContext('2d');
  // Another copy is drawn meanwhile: this one does not go over it.
  if (!ctx || isStale()) return;
  ctx.setTransform(FINE, 0, 0, FINE, 0, 0);
  ctx.clearRect(0, 0, WIDE, still.high);
  for (const [i, { cut, place }] of cuts.entries()) {
    const [image, out] = pictures[i] ?? [];
    if (!image) continue;
    if (place && out) {
      // What was there goes first, by as much as the new picture brings.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(out, ...place.at);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(faded(image, cut, out, place), ...place.at);
    } else ctx.drawImage(image, ...cut.at);
    ctx.globalCompositeOperation = 'source-over';
    image.close();
    out?.close();
  }
}

const corners = (points: readonly (readonly [number, number])[]) =>
  points.map((p) => p.join(',')).join(' ');

function Jaw({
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
  const jaw = upper ? 'upper' : 'lower';
  const file = FILES[stillOf(teeth)][jaw];
  const own = inJaw(teeth, upper);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [still, setStill] = useState<Still | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const stop = new AbortController();
    fetch(file, { signal: stop.signal })
      .then(async (answer) => {
        if (!answer.ok) throw new Error(String(answer.status));
        const read = unpacked(await answer.arrayBuffer());
        if (!stop.signal.aborted) setStill(read);
      })
      // The lists beside it say everything it shows.
      .catch(() => undefined);
    return () => {
      stop.abort();
    };
  }, [file]);
  const seen = JSON.stringify(own);
  useEffect(() => {
    if (!still || !canvas.current) return;
    let gone = false;
    draw(canvas.current, still, JSON.parse(seen) as DrawnTooth[], () => gone)
      .then(() => {
        if (!gone) setReady(true);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [still, seen]);
  const line = chosen === null ? undefined : still?.teeth.get(chosen)?.edge;
  return (
    <div className="patient-jaw" data-ready={ready ? '' : undefined}>
      <canvas ref={canvas} width={WIDE * FINE} height={HIGH[jaw] * FINE} />
      {still === null ? null : (
        <svg viewBox={`0 0 ${String(WIDE)} ${String(HIGH[jaw])}`}>
          {line && own.some((t) => t.tooth === chosen) ? (
            <polygon className="patient-ring" points={corners(line)} />
          ) : null}
          {own.map((t) => {
            const tooth = still.teeth.get(t.tooth);
            if (!tooth) return null;
            return (
              // biome-ignore lint/a11y/noStaticElementInteractions: every tooth is a button of the lists beside it
              // biome-ignore lint/a11y/useKeyWithClickEvents: every tooth is a button of the lists beside it
              <g
                key={t.tooth}
                data-tooth={t.tooth}
                onClick={() => {
                  onTooth(t.tooth);
                }}
              >
                <polygon className="patient-cell" points={corners(tooth.cell)} />
                {badgesOf(t, tooth).map(({ kind, at: [x, y], size }) => (
                  <foreignObject
                    key={kind}
                    x={x - size / 2 - 2}
                    y={y - size / 2 - 2}
                    width={size + 4}
                    height={size + 4}
                  >
                    <PatientMark kind={kind} size={size} />
                  </foreignObject>
                ))}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** The two arches, the patient's right at the left of the sheet, as their dentist faces them. */
export function PatientMouthPicture({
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
    <div className="patient-arches" data-theme="light" dir="ltr" aria-hidden="true">
      <p>
        <span dir="auto">{right}</span>
        <span dir="auto">{left}</span>
      </p>
      <Jaw {...shared} upper />
      <Jaw {...shared} upper={false} />
    </div>
  );
}

/** The mark of a kind: beside its words in the key and the lists, and on the picture (`size`). */
export const PatientMark = ({ kind, size }: { kind: PatientKind; size?: number }) => (
  <i
    className="patient-mark"
    data-kind={kind}
    data-badge={size === undefined ? undefined : ''}
    style={size === undefined ? undefined : { width: size, height: size }}
    aria-hidden="true"
  />
);
