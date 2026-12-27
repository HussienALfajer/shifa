// What is recorded on the chosen place: its side first, then the pain and the signs.
import type { ReactNode } from 'react';
import {
  type Draft,
  otherSidePressed,
  type Pain,
  type PainKind,
  SIDES,
  type Sign,
  whyNotSaved,
} from './model.ts';
import { HUE } from './pictures.ts';
import { onBody, partsNear, region } from './regions.ts';
import type { Drawn, Side } from './types.ts';
import { PAIN, placeOf, SIDE, SIGN } from './words.ts';

const KINDS = Object.keys(PAIN) as PainKind[];
const SIGNS = Object.keys(SIGN) as Sign[];

function Chips<T extends string>({
  label,
  all,
  is,
  name,
  dot,
  onPick,
}: {
  label: string;
  all: readonly T[];
  is: (x: T) => boolean;
  name: (x: T) => string;
  dot?: (x: T) => string;
  onPick: (x: T) => void;
}) {
  return (
    <fieldset className="wrap" aria-label={label}>
      {all.map((x) => (
        <button
          key={x}
          type="button"
          className="chip"
          aria-pressed={is(x)}
          onClick={() => {
            onPick(x);
          }}
        >
          {dot ? <i style={{ background: dot(x) }} /> : null}
          {name(x)}
        </button>
      ))}
    </fieldset>
  );
}
function Part({ title, tour, children }: { title: string; tour?: string; children: ReactNode }) {
  return (
    <section data-tour={tour}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}
function SideAsk({
  of,
  side,
  pressed,
  title,
  tour,
  onSide,
}: {
  of: string;
  side: Side | undefined;
  pressed: Drawn | undefined;
  title: string;
  tour?: string;
  onSide: (s: Side) => void;
}) {
  const all = SIDES[region(of).rule];
  if (all.length === 1) return null;
  const other = pressed && otherSidePressed(of, side, pressed);
  return (
    <div className={side ? undefined : 'ask'} data-tour={tour}>
      <Part title={side ? 'الجهة' : title}>
        <Chips
          label={title}
          all={all}
          is={(s) => s === side}
          name={(s) => SIDE[s]}
          onPick={onSide}
        />
        {other && side ? (
          <p className="warn">
            {`اخترت ${SIDE[side]}، وضغطت على جهة ${SIDE[other]} في الرسم. تأكّد من الجهة.`}
          </p>
        ) : null}
      </Part>
    </div>
  );
}

export function RecordPanel({
  draft,
  aiming,
  roomy,
  onChange,
  onPlace,
  onAim,
  onSave,
  onClose,
}: {
  draft: Draft;
  aiming: boolean;
  /** There is room to show the names of near places at once. */
  roomy: boolean;
  onChange: (part: Partial<Draft>) => void;
  onPlace: (id: string) => void;
  /** The next press on the drawing says where the pain goes to. */
  onAim: (on: boolean) => void;
  onSave: () => void;
  onClose: () => void;
}) {
  const { pain } = draft;
  const setPain = (part: Partial<Pain>) => {
    if (pain) onChange({ pain: { ...pain, ...part } });
  };
  const parts = partsNear(draft.region);
  const why = whyNotSaved(draft);
  return (
    <div className="card record">
      <header aria-live="polite">
        <h2>
          <small>{draft.id === undefined ? 'تسجيل جديد' : 'تعديل تسجيل محفوظ'}</small>
          {placeOf(draft.region, draft.side)}
        </h2>
      </header>
      <SideAsk
        of={draft.region}
        side={draft.side}
        pressed={draft.pressed}
        title="أي جهة من جسم المريض؟"
        tour="side"
        onSide={(side) => {
          onChange({ side });
        }}
      />
      {parts.length > 1 ? (
        <details open={roomy && parts.length < 6}>
          <summary>{`اختر الموضع بالاسم: ${region(draft.region).name.replace(/^[^:]+: /, '')}`}</summary>
          <Chips
            label="المواضع القريبة"
            all={parts.map((r) => r.id)}
            is={(id) => id === draft.region}
            name={(id) =>
              region(id).name.replace(
                onBody(region(id)).area === 'body' && region(id).parent
                  ? /^(?:الفقرة|المستوى) |^[^:]+: /
                  : /^$/,
                '',
              )
            }
            onPick={onPlace}
          />
        </details>
      ) : null}
      <Part title="الألم" tour="pain">
        <Chips
          label="نوع الألم"
          all={KINDS}
          is={(k) => pain?.kind === k}
          name={(k) => PAIN[k]}
          dot={(k) => HUE[k]}
          onPick={(k) => {
            if (pain?.kind === k) {
              onChange({ pain: undefined });
              onAim(false);
              return;
            }
            onChange({
              pain: { intensity: undefined, radiates: false, to: undefined, ...pain, kind: k },
            });
          }}
        />
      </Part>
      {pain ? (
        <>
          <Part title="الشدة: 0 لا ألم، و10 أشد ألم">
            <div dir="ltr" className="scale10">
              {Array.from({ length: 11 }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`الشدة ${String(i)}`}
                  aria-pressed={pain.intensity === i}
                  onClick={() => {
                    setPain({ intensity: i });
                  }}
                >
                  {i}
                </button>
              ))}
            </div>
          </Part>
          <fieldset className="pair" aria-label="هل يمتد الألم">
            {[false, true].map((far) => (
              <button
                key={String(far)}
                type="button"
                aria-pressed={pain.radiates === far}
                onClick={() => {
                  setPain({ radiates: far, to: undefined });
                  onAim(far);
                }}
              >
                {far ? 'يمتد إلى مكان آخر' : 'في مكانه'}
              </button>
            ))}
          </fieldset>
          {pain.radiates ? (
            <div className={pain.to && !aiming ? undefined : 'ask'}>
              <p>
                {pain.to && !aiming
                  ? `يمتد إلى: ${placeOf(pain.to.region, pain.to.side)}`
                  : 'اضغط على الرسم المكان الذي يصل إليه الألم.'}
              </p>
              {pain.to && !aiming ? (
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    onAim(true);
                  }}
                >
                  غيّر المكان
                </button>
              ) : null}
            </div>
          ) : null}
          {pain.to ? (
            <SideAsk
              of={pain.to.region}
              side={pain.to.side}
              pressed={pain.to.pressed}
              title="إلى أي جهة يمتد؟"
              onSide={(side) => {
                if (pain.to) setPain({ to: { ...pain.to, side } });
              }}
            />
          ) : null}
        </>
      ) : null}
      <Part title="ما وجدته عند الفحص" tour="signs">
        <Chips
          label="علامات"
          all={SIGNS}
          is={(s) => draft.signs.includes(s)}
          name={(s) => SIGN[s]}
          onPick={(s) => {
            const { signs } = draft;
            onChange({ signs: signs.includes(s) ? signs.filter((x) => x !== s) : [...signs, s] });
          }}
        />
      </Part>
      <div className="save" data-tour="save">
        {why ? <p className="quiet">{why}</p> : null}
        <div className="acts">
          <button type="button" className="pill go" disabled={why !== undefined} onClick={onSave}>
            احفظ
          </button>
          <button type="button" className="pill" onClick={onClose}>
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
