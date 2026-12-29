// No tooth is chosen (the approved drawings «زيارة مفتوحة»): the plan of the whole mouth, what belongs
// to an arch and not to a tooth, and which teeth the patient has.
import {
  AREAS,
  type Area,
  DENTITIONS,
  type Dentition,
  type Mouth,
  standing,
  startingTeeth,
  type ToothHeld,
  unitsWith,
} from '@shifa/dental-chart';
import { Button } from '@shifa/ui';
import { useState } from 'react';
import { Answers, CARD, QUIET, ROW } from './parts.tsx';
import { Records } from './records.tsx';
import type { TeethView } from './teeth-view.ts';
import { areaWord, bridgeTeeth, type DentalText, draftWords, nameOf } from './text.ts';
import type { Recording } from './use-recording.ts';

const WIDE = ['scaling', 'partial', 'full'] as const;
type Wide = (typeof WIDE)[number];
const NAME = { scaling: 'wideScaling', partial: 'widePartial', full: 'wideFull' } as const;
const ARCHES: readonly Area[] = ['upper', 'lower'];

/** The plan, a bridge once. */
const plansOf = (mouth: Mouth): ToothHeld[] => {
  const plans = standing(mouth.records).filter(
    (r) => r.tooth !== null && r.values.status === 'planned',
  );
  return plans.filter((r) => unitsWith(plans, r)[0] === r);
};

function WideAsk({
  item,
  rec,
  text,
  onDone,
}: {
  item: Wide;
  rec: Recording;
  text: DentalText;
  onDone: () => void;
}) {
  const planned = rec.layer === 'planned';
  const isScaling = item === 'scaling';
  const ask = isScaling
    ? text(planned ? 'askScalingPlan' : 'askScalingToday')
    : text(planned ? 'askDenturePlan' : 'askDentureNow');
  return (
    <Answers
      label={text(NAME[item])}
      ask={ask}
      all={(isScaling ? AREAS : ARCHES).map((a) => ({ value: a, name: areaWord(text, a) }))}
      onPick={(area) => {
        const draft = {
          kind: 'add' as const,
          item: isScaling ? ('scaling' as const) : ('denture' as const),
          said: {
            status: planned ? 'planned' : isScaling ? 'done_here' : 'existing',
            ...(isScaling ? {} : { detail: item }),
          } as const,
          parts: [{ recordId: crypto.randomUUID(), tooth: null, beside: false, area, role: null }],
          groupId: null,
          ends: [],
        };
        rec.attempt(draft, {
          item: draft.item,
          title: `${text(NAME[item])}: ${areaWord(text, area)}`,
          action: text('takeIt', { item: text(NAME[item]) }),
          telling: { after: isScaling && !planned ? text('lineBill') : undefined },
        });
        onDone();
      }}
    />
  );
}

export function WholeMouth({
  mouth,
  rec,
  text,
  view,
}: {
  mouth: Mouth;
  rec: Recording;
  text: DentalText;
  view: TeethView;
}) {
  const [asked, setAsked] = useState<Wide | 'kind' | null>(null);
  const wide = standing(mouth.records).filter((r) => r.area !== null);
  const plans = plansOf(mouth);
  const count = plans.length + wide.filter((r) => r.values.status === 'planned').length;
  const { dentition } = mouth.teeth;
  const toggle = (next: Wide | 'kind') => {
    setAsked(asked === next ? null : next);
  };
  const setKind = (kind: Dentition) => {
    setAsked(null);
    const draft = {
      kind: 'dentition' as const,
      recordId: crypto.randomUUID(),
      teeth: startingTeeth(kind),
      ends: [],
    };
    // The plans on the teeth that go are asked about, as when a tooth is missing.
    rec.attempt(draft, {
      item: 'missing',
      title: draftWords(text, draft, mouth),
      action: text('changeTeeth'),
      telling: { no: 'lineNotChanged' },
    });
  };
  return (
    <section aria-label={text('whole')} data-testid="whole-mouth" className={CARD}>
      <h2 className="m-0 text-body leading-heading font-semibold">{text('whole')}</h2>
      {plans.length + wide.length === 0 ? (
        <p className={QUIET}>{text(rec.readOnly ? 'wholeEmptyRead' : 'wholeEmpty')}</p>
      ) : (
        <p className={QUIET}>{text('wholePlan', { count })}</p>
      )}
      {wide.length > 0 && <Records records={wide} rec={rec} text={text} view={view} />}
      {plans.length > 0 && (
        <ul className="m-0 flex list-none flex-col p-0">
          {plans.map((r) => {
            const units = unitsWith(standing(mouth.records), r);
            return (
              <li key={r.id} className="border-t border-border-default first:border-t-0">
                <Button
                  variant="ghost"
                  className="w-full justify-start gap-3 font-regular"
                  onClick={() => {
                    if (r.tooth !== null) rec.open(r.tooth);
                  }}
                >
                  <span className="flex items-center gap-3">
                    <b dir="ltr" className="min-w-10 text-start font-semibold tabular-nums">
                      {bridgeTeeth(units.map((u) => u.tooth))}
                    </b>
                    {nameOf(text, r.values)}
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {!rec.readOnly && (
        <>
          <div className={ROW}>
            {WIDE.map((k) => (
              <Button
                key={k}
                size="sm"
                className="rounded-pill"
                aria-expanded={asked === k}
                onClick={() => {
                  toggle(k);
                }}
              >
                {text(NAME[k])}
              </Button>
            ))}
            <Button
              size="sm"
              className="rounded-pill"
              aria-expanded={asked === 'kind'}
              onClick={() => {
                toggle('kind');
              }}
            >
              {text('teethKindOf', { kind: text(`dentition_${dentition}`) })}
            </Button>
          </div>
          {asked === 'kind' && (
            <Answers
              label={text('teethKind')}
              all={DENTITIONS.map((d) => ({ value: d, name: text(`dentition_${d}`) }))}
              value={dentition}
              onPick={setKind}
            />
          )}
          {asked !== null && asked !== 'kind' && (
            <WideAsk
              item={asked}
              rec={rec}
              text={text}
              onDone={() => {
                setAsked(null);
              }}
            />
          )}
        </>
      )}
    </section>
  );
}
