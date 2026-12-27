// The skeleton: where it hurts and what was found, recorded on the bones and shown to the patient.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Tour } from '../mouth/tour.tsx';
import { useDark, useHeight, useKeys, useRoom } from '../mouth/use-page.ts';
import { BodyStage } from './body-stage.tsx';
import { ExplainDock, storyYaw } from './explain.tsx';
import {
  begin,
  type Draft,
  type Finding,
  isStarted,
  isUnsaved,
  moveTo,
  onlySide,
  reopen,
  sameSpot,
  save,
  whyNotSaved,
} from './model.ts';
import { RecordPanel } from './panel.tsx';
import { picture, sideOf } from './pictures.ts';
import { areaOf, onBody, region } from './regions.ts';
import {
  Again,
  AskCard,
  Credit,
  Faces,
  recordFace,
  SavedList,
  STOPS,
  turnedFace,
} from './screen-parts.tsx';
import type { View } from './stage.ts';
import type { Area, Drawn } from './types.ts';
import { placeOf, SIDE } from './words.ts';

const GAP = 20;
const SHEET = 190;

export function SkeletonScreen({
  findings,
  canUndo,
  onChange,
  onUndo,
  onUnsaved,
  onTour,
}: {
  findings: readonly Finding[];
  canUndo: boolean;
  onChange: (next: readonly Finding[]) => void;
  onUndo: () => void;
  /** Whether a record is open that would be lost. */
  onUnsaved?: (is: boolean) => void;
  /** The walk was asked for. */
  onTour?: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const room = useRoom(root);
  const phone = room === 'phone';
  const [draft, setDraft] = useState<Draft | undefined>(undefined);
  /** The next press on the drawing says where the pain goes to. */
  const [aiming, setAiming] = useState(false);
  /** A place pressed while a saved record is open: moved only when that is said. */
  const [asked, setAsked] = useState<{ id: string; side: Drawn } | undefined>(undefined);
  /** Something else was pressed while a draft is not saved: what to do once that is settled. */
  const [leaving, setLeaving] = useState<{ go: (all: readonly Finding[]) => void } | undefined>(
    undefined,
  );
  const [notice, setNotice] = useState('');
  const [over, setOver] = useState('');
  const [whole, setWhole] = useState(false);
  const [face, setFace] = useState<'front' | 'back'>('front');
  const [explain, setExplain] = useState(false);
  const [told, setTold] = useState<number | undefined>(undefined);
  const [yaw, setYaw] = useState(0);
  const [tour, setTour] = useState(false);
  const [dock, dockHeight] = useHeight();

  const story = explain ? findings.find((f) => f.id === told) : undefined;
  const chosen = explain ? story : draft;
  const near = chosen ? areaOf(chosen.region) : 'body';
  const area: Area = (explain ? story?.pain?.to : aiming || whole) ? 'body' : near;
  const at = useMemo(() => chosen && { id: chosen.region, side: sideOf(chosen) }, [chosen]);
  const shown = useMemo(() => picture(findings, draft, story), [findings, draft, story]);
  /** On a phone the record lies over the lower part of the drawing. */
  const covered = phone && draft !== undefined && !aiming;
  const foot = explain && room === 'wide' ? dockHeight + GAP : covered ? SHEET : 0;
  const view = useMemo<View>(
    () => ({ mode: explain ? 'explain' : 'record', area, at, face, yaw, foot }),
    [explain, area, at, face, yaw, foot],
  );
  useDark(explain);

  useEffect(() => {
    if (covered) root.current?.querySelector('.stage')?.scrollIntoView({ block: 'start' });
  }, [covered]);

  // A place that was only pressed is something begun as well.
  const unsaved = draft !== undefined && (draft.id === undefined || isUnsaved(findings, draft));
  useEffect(() => {
    onUnsaved?.(unsaved);
  }, [onUnsaved, unsaved]);

  const close = () => {
    setDraft(undefined);
    setAiming(false);
    setNotice('');
    setAsked(undefined);
    setLeaving(undefined);
    setWhole(false);
  };
  /** What is not saved is never thrown away without a word. */
  const leave = (go: (all: readonly Finding[]) => void) => {
    if (draft && isUnsaved(findings, draft)) setLeaving({ go });
    else {
      close();
      go(findings);
    }
  };
  const edit = (f: Finding) => {
    leave(() => {
      setDraft(reopen(f));
    });
  };
  const tell = (f: Finding | undefined) => {
    setTold(f?.id);
    setYaw(storyYaw(f));
  };
  const enter = (to: boolean) => {
    leave(() => {
      setTour(false);
      setExplain(to);
      tell(undefined);
    });
  };
  const move = (from: Draft, id: string, side: Drawn) => {
    const moved =
      from.pressed === side || areaOf(id) === 'spine'
        ? moveTo(from, id)
        : { ...moveTo(from, id), side: onlySide(id) };
    setDraft({ ...moved, pressed: side });
  };
  const press = (id: string, side: Drawn) => {
    if (draft?.pain && aiming) {
      const to = { region: id, side: onlySide(id), pressed: side };
      setDraft({ ...draft, pain: { ...draft.pain, to } });
      setAiming(false);
      setWhole(true);
      return;
    }
    setWhole(false);
    if (!draft || !isStarted(draft)) {
      const same = draft && (draft.pressed === side || areaOf(id) === 'spine');
      setDraft(same ? { ...moveTo(draft, id), pressed: side } : begin(id, side));
      setNotice('');
      return;
    }
    // A finer place of what is already open needs no question.
    if (draft.id !== undefined && onBody(region(id)) !== onBody(region(draft.region))) {
      setAsked({ id, side });
      return;
    }
    if (id !== draft.region) setNotice(`انتقل التسجيل إلى: ${region(id).name}. لم يُحفظ بعد.`);
    move(draft, id, side);
  };
  useKeys((e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (!explain && !draft) onUndo();
    } else if (e.key === 'Escape') {
      if (tour) setTour(false);
      else if (explain) enter(false);
      else if (aiming) setAiming(false);
      else if (draft && !isStarted(draft)) close();
    }
  });

  const here = draft ? findings.filter((f) => f.id !== draft.id && sameSpot(f, draft)) : [];
  const line = aiming
    ? 'اضغط الآن على المكان الذي يصل إليه الألم.'
    : notice || over || (draft ? 'أكمل التسجيل ثم احفظه.' : 'اضغط مكان الشكوى على الهيكل.');
  const list = (
    <SavedList
      findings={findings}
      open={draft?.id}
      onEdit={edit}
      onRemove={(f) => {
        leave((all) => {
          onChange(all.filter((x) => x.id !== f.id));
        });
      }}
    />
  );
  const panel = draft ? (
    <>
      {leaving ? (
        <AskCard
          text="لم يُحفظ التسجيل المفتوح. ماذا تفعل به؟"
          answers={[
            ...(whyNotSaved(draft)
              ? []
              : [
                  {
                    label: 'احفظه',
                    run: () => {
                      const all = save(findings, draft);
                      onChange(all);
                      close();
                      leaving.go(all);
                    },
                  },
                ]),
            {
              label: 'ارجع إليه',
              run: () => {
                setLeaving(undefined);
              },
            },
            {
              label: 'تجاهله',
              run: () => {
                close();
                leaving.go(findings);
              },
            },
          ]}
        />
      ) : null}
      {asked ? (
        <AskCard
          text={`هذا تسجيل محفوظ. هل تنقله إلى: ${region(asked.id).name}؟`}
          answers={[
            {
              label: 'انقله',
              run: () => {
                move(draft, asked.id, asked.side);
                setAsked(undefined);
              },
            },
            {
              label: 'اتركه مكانه',
              run: () => {
                setAsked(undefined);
              },
            },
          ]}
        />
      ) : null}
      {draft.id === undefined ? <Again records={here} onEdit={edit} /> : null}
      <RecordPanel
        draft={draft}
        aiming={aiming}
        roomy={!phone}
        onChange={(part) => {
          setDraft({ ...draft, ...part });
        }}
        onPlace={(id) => {
          setWhole(false);
          setDraft(moveTo(draft, id));
        }}
        onAim={setAiming}
        onSave={() => {
          onChange(save(findings, draft));
          close();
          // The button that was pressed is gone: the keys go on from the screen itself.
          root.current?.focus();
          setNotice(`حُفظ: ${placeOf(draft.region, draft.side)}.`);
        }}
        onClose={close}
      />
    </>
  ) : (
    <div className="card">
      <p className="quiet">اضغط أي مفصل أو عظم على الرسم لتسجّل عليه.</p>
    </div>
  );
  const side = at?.side ?? 'midline';
  const said = chosen?.side !== undefined;
  const faces = explain
    ? [turnedFace(area, yaw, side)]
    : [false, true].map((second) => recordFace(area, second, side, said));

  return (
    <div
      ref={root}
      tabIndex={-1}
      className="mouth bones"
      data-mode={explain ? 'explain' : 'record'}
      data-room={room}
      data-tour-on={tour}
      data-theme={explain ? 'dark' : undefined}
    >
      <div className="bar">
        <fieldset className="mode" aria-label="ماذا تفعل الآن" data-tour="mode">
          {[false, true].map((to) => (
            <button
              key={String(to)}
              type="button"
              aria-pressed={explain === to}
              onClick={() => {
                enter(to);
              }}
            >
              {to ? 'شرح للمريض' : 'تسجيل'}
            </button>
          ))}
        </fieldset>
        {explain ? null : (
          <>
            {phone ? (
              <fieldset className="pair" aria-label="وجه الرسم">
                {(['front', 'back'] as const).map((f, i) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={face === f}
                    onClick={() => {
                      setFace(f);
                    }}
                  >
                    {faces[i]?.name.replace(/^.*: | \(.*$/g, '')}
                  </button>
                ))}
              </fieldset>
            ) : null}
            <p className="line" aria-live="polite">
              {line}
            </p>
            <button
              type="button"
              className="pill"
              disabled={!canUndo || draft !== undefined}
              onClick={onUndo}
            >
              تراجع
            </button>
            <button
              type="button"
              className="pill"
              aria-expanded={tour}
              onClick={() => {
                if (!tour) onTour?.();
                setTour(!tour);
              }}
            >
              كيف أستخدمها؟
            </button>
          </>
        )}
      </div>
      <div className="main">
        <BodyStage
          shown={shown}
          view={view}
          hands={{
            press,
            hover: (p) => {
              setOver(
                p ? `${region(p.id).name}${p.side === 'midline' ? '' : `، ${SIDE[p.side]}`}` : '',
              );
            },
            turned: setYaw,
          }}
        >
          <Faces
            faces={phone && !explain ? faces.slice(face === 'front' ? 0 : 1).slice(0, 1) : faces}
          />
          {!explain && near !== 'body' ? (
            <button
              type="button"
              dir="rtl"
              className="pill out"
              style={{ bottom: foot + 14 }}
              onClick={() => {
                setWhole(!whole);
              }}
            >
              {area === 'body' ? 'اقترب من الموضع' : 'الجسم كله'}
            </button>
          ) : null}
        </BodyStage>
        {tour ? (
          <Tour
            stops={STOPS}
            onStop={undefined}
            onEnd={() => {
              setTour(false);
            }}
          />
        ) : null}
        {explain ? (
          <ExplainDock
            dock={dock}
            findings={findings}
            story={story}
            yaw={yaw}
            onStory={tell}
            onYaw={setYaw}
          />
        ) : (
          <Credit />
        )}
      </div>
      {explain ? null : phone && draft ? (
        <>
          <section className="sheet" data-open={!aiming} aria-label="التسجيل">
            {panel}
          </section>
          {list}
        </>
      ) : (
        <aside data-tour="panel">
          {panel}
          {list}
        </aside>
      )}
    </div>
  );
}
