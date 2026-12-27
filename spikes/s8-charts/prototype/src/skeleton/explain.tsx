// The dark room for the skeleton: one record after the other, in the patient's words.
import type { Finding } from './model.ts';
import { plainPlace, told } from './patient.ts';
import { hueOf } from './pictures.ts';
import { areaOf, onBody, region } from './regions.ts';

const TURNS = [
  [0, 'من الأمام'],
  [180, 'من الخلف'],
  [90, 'من اليمين'],
  [-90, 'من اليسار'],
] as const;

/** From where a record is seen best: the back from behind, the rest from its own side. */
export function storyYaw(f: Finding | undefined): number {
  if (!f) return 0;
  const lean = f.side === 'right' ? 28 : f.side === 'left' ? -28 : 0;
  const place = onBody(region(f.region));
  if (place.only === 'back' || place.rule === 'spine') return 180 - (lean || 26);
  return areaOf(f.region) === 'body' ? lean : 0;
}

export function ExplainDock({
  dock,
  findings,
  story,
  yaw,
  onStory,
  onYaw,
}: {
  dock: (el: HTMLElement | null) => void;
  findings: readonly Finding[];
  story: Finding | undefined;
  yaw: number;
  onStory: (f: Finding | undefined) => void;
  onYaw: (yaw: number) => void;
}) {
  const turn = ((((Math.round(yaw / 90) * 90) % 360) + 450) % 360) - 90;
  const i = story ? findings.indexOf(story) : -1;
  return (
    <div className="dock" ref={dock}>
      {story ? (
        <div className="told">
          <div aria-live="polite">
            <h2>{plainPlace(story.region, story.side)}</h2>
            <p>{told(story)}</p>
          </div>
        </div>
      ) : (
        <fieldset className="views" aria-label="كيف تنظر إلى الجسم">
          {TURNS.map(([to, name]) => (
            <button
              key={to}
              type="button"
              className="pill"
              aria-pressed={turn === to}
              onClick={() => {
                onYaw(to);
              }}
            >
              {name}
            </button>
          ))}
        </fieldset>
      )}
      {findings.length === 0 ? (
        <p className="told-none">لا شيء مسجّل يحتاج شرحًا. اسحب الجسم لتديره.</p>
      ) : (
        <div className="play">
          <button
            type="button"
            className="pill"
            disabled={i <= 0}
            onClick={() => {
              onStory(findings[i - 1]);
            }}
          >
            السابق
          </button>
          <div className="stops">
            {findings.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={f.id === story?.id}
                style={{ borderBottomColor: hueOf(f) }}
                onClick={() => {
                  onStory(f);
                }}
              >
                {plainPlace(onBody(region(f.region)).id, f.side)}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="pill go"
            onClick={() => {
              onStory(findings[i + 1]);
            }}
          >
            {story === undefined ? 'ابدأ الشرح' : i === findings.length - 1 ? 'انتهى' : 'التالي'}
          </button>
          {story ? (
            <button
              type="button"
              className="pill"
              onClick={() => {
                onStory(undefined);
              }}
            >
              الجسم كله
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
