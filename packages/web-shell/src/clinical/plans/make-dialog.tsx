// «خطة جديدة» (slice B-02-03; spec B-02a criteria 3–5, 7; design/screens/dental-plans/make, make-held): of what
// is planned on the teeth, each with the treatment of the clinic's list that fits it. What another
// plan holds is shown and not taken; an implant and a bridge over one gap become two ways for it.
import type { Mouth } from '@shifa/dental-chart';
import { countOf } from '@shifa/dental-plans';
import { Badge, Callout, Checkbox, Input, Radio, RadioGroup, useToast } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { nameOf } from '../teeth/text.ts';
import { Ask, Line, ROW, ROWS } from './ask.tsx';
import { type FreeRecord, type PatientPlans, type Treatment, unitsOf } from './data.ts';
import { editOf, nextOf, type PlanItem, paired } from './draft.ts';
import type { Place, PlanWords } from './place.ts';
import { PlaceBox } from './rows.tsx';
import { type Said, SaidCallout } from './said.tsx';
import type { PlansPage } from './use-plans.ts';

/** The contract's limit. */
const NAME_MAX = 80;
const keyOf = ({ recordIds }: FreeRecord) => recordIds[0] ?? '';

interface Pair {
  readonly implant: FreeRecord;
  readonly bridge: FreeRecord;
  /** The chart says that the bridge hangs there; else the dentist says whether they are two ways. */
  readonly isSure: boolean;
}
/** From the patient's right to their left. */
const along = (n: number) => ([1, 4, 5, 8].includes(Math.floor(n / 10)) ? -(n % 10) : n % 10);
/** Whether the bridge hangs over the tooth: one that rests on the implant needs it. Null: not known. */
function hangsOver(bridge: FreeRecord, tooth: number, mouth: Mouth | null): boolean | null {
  const unit = mouth?.records.find((r) => r.tooth === tooth && bridge.recordIds.includes(r.id));
  if (unit) return unit.values.role !== null && unit.values.role !== 'abutment';
  const [from, to] = [Math.min, Math.max].map((end) => end(...bridge.teeth.map(along)));
  return along(tooth) === from || along(tooth) === to ? false : null;
}
/** One planned implant and one planned bridge over its place: two ways to fill the gap. */
function pairIn(chosen: readonly FreeRecord[], mouth: Mouth | null): Pair | null {
  const implants = chosen.filter((f) => f.item === 'implant');
  const [implant] = implants;
  const [tooth] = implant?.teeth ?? [];
  if (implant === undefined || tooth === undefined || implants.length !== 1) return null;
  const bridges = chosen.filter((f) => f.item === 'bridge' && f.teeth.includes(tooth));
  const [bridge] = bridges;
  if (bridge === undefined || bridges.length !== 1) return null;
  const hangs = hangsOver(bridge, tooth, mouth);
  return hangs === false ? null : { implant, bridge, isSure: hangs === true };
}
/** What the open plans hold, a treatment once, each with the plan it is in. */
function heldIn({ held, plans }: PatientPlans): { item: PlanItem; plan: string }[] {
  const seen = new Set<string>();
  return held.flatMap(({ recordId, planId, planName }) => {
    const plan = plans.find((p) => p.id === planId);
    const item = [...(plan ? (nextOf(plan)?.items ?? []) : []), ...(plan?.items ?? [])].find((i) =>
      i.recordIds.includes(recordId),
    );
    if (item === undefined || seen.has(item.id)) return [];
    seen.add(item.id);
    return [{ item, plan: planName }];
  });
}

export function MakeDialog({
  page,
  data,
  branchId,
  mouth,
  words,
  online,
  onClose,
}: {
  page: PlansPage;
  data: PatientPlans;
  branchId: string;
  /** The teeth of an open visit; null: not read here. */
  mouth: Mouth | null;
  words: PlanWords;
  online: boolean;
  onClose: () => void;
}) {
  const { text, at, where, money, teeth } = words;
  const toast = useToast();
  // As it was read when the question opened: nothing changes under the hand.
  const [{ free, treatments, held }] = useState(() => ({ ...data, held: heldIn(data) }));
  const [name, setName] = useState(held.length > 0 ? '' : text('planNameUsual'));
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [which, setWhich] = useState<Readonly<Record<string, string>>>({});
  const [saysPaired, setPaired] = useState<boolean | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const [isSaving, setSaving] = useState(false);

  const fits = free.filter((f) => f.serviceIds.length > 0);
  const lost = free.length - fits.length;
  const chosen = fits.filter((f) => !off.has(keyOf(f)));
  const pair = pairIn(chosen, mouth);
  const isPaired = saysPaired ?? pair?.isSure ?? false;
  const serviceOf = (f: FreeRecord) => which[keyOf(f)] ?? f.serviceIds[0] ?? '';
  const treatmentOf = (id: string): Treatment | undefined =>
    treatments.find((t) => t.serviceId === id);
  const itemName = ({ item, detail }: FreeRecord) =>
    nameOf(teeth, { item, detail, status: 'planned' });
  const label = (f: FreeRecord) =>
    f.serviceIds.length === 1 ? (treatmentOf(serviceOf(f))?.name ?? itemName(f)) : itemName(f);
  const change = () => {
    setSaid(null);
  };

  const make = async () => {
    setSaid(null);
    setSaving(true);
    const body = {
      ...{ name: name.trim(), branchId },
      records: chosen.map((f) => ({ recordIds: f.recordIds, serviceId: serviceOf(f) })),
    };
    const end = await page.write({
      ...{ name: 'make', planId: null, did: '', what: body },
      ask: (api, commandId) =>
        api.POST('/clinical/patients/{id}/plans', {
          params: { path: { id: page.of.patientId } },
          body: { ...body, commandId },
        }),
    });
    if (end.kind === 'said') {
      setSaid(end.said);
      setSaving(false);
      return;
    }
    if (end.kind === 'ok') {
      const { plan } = end;
      page.choose(plan.id);
      if (pair !== null && isPaired) {
        const ways = plan.items.filter((i) =>
          [pair.implant, pair.bridge].some((f) =>
            f.recordIds.some((id) => i.recordIds.includes(id)),
          ),
        );
        const both = await page.save(
          plan,
          paired(
            editOf(plan),
            ways.map((i) => i.id),
          ),
          text('didPair'),
        );
        // The plan is there: only the two ways are not one place yet.
        if (both.kind === 'said') toast.show({ type: 'error', title: text('madePairLost') });
      }
    }
    onClose();
  };

  const row = (key: string, place: Place, mark: ReactNode, body: ReactNode, end: ReactNode) => (
    <li key={key} className={ROW}>
      {mark}
      <PlaceBox place={place} words={words} />
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col">{body}</div>
      {end}
    </li>
  );
  const named = (title: string, place: Place) => (
    <>
      <b className="font-semibold">{title}</b>
      {where(place) !== '' && (
        <span className="text-caption leading-body text-text-muted">{where(place)}</span>
      )}
    </>
  );
  const spoken = (title: string, place: Place) => (
    <span className="sr-only">{`${title}، ${at(place)}`}</span>
  );
  const freeRow = (f: FreeRecord) => {
    const title = label(f);
    const key = keyOf(f);
    const isOn = !off.has(key);
    const price = treatmentOf(serviceOf(f))?.price;
    const per = treatmentOf(serviceOf(f))?.dental.per;
    const count = per === undefined ? 1 : countOf(per, unitsOf(f));
    if (f.serviceIds.length === 0)
      return row(key, f, null, named(title, f), <Badge tone="warning">{text('noFit')}</Badge>);
    return row(
      key,
      f,
      <Checkbox
        checked={isOn}
        disabled={isSaving}
        onCheckedChange={(on) => {
          change();
          const next = new Set(off);
          if (on) next.delete(key);
          else next.add(key);
          setOff(next);
        }}
      >
        {spoken(title, f)}
      </Checkbox>,
      <>
        {named(title, f)}
        {isOn && f.serviceIds.length > 1 && (
          <RadioGroup
            label={text('whichTreatment', { item: title })}
            value={serviceOf(f)}
            disabled={isSaving}
            onValueChange={(next) => {
              change();
              setWhich({ ...which, [key]: next });
            }}
          >
            {f.serviceIds.flatMap((id) => {
              const t = treatmentOf(id);
              if (t === undefined) return [];
              return [
                <Radio key={id} value={id}>
                  {t.price ? `${t.name}، ${money(t.price)}` : t.name}
                </Radio>,
              ];
            })}
          </RadioGroup>
        )}
      </>,
      price && (
        <b className="font-semibold tabular-nums">
          <bdi>
            {money({
              currency: price.currency,
              minor: String(BigInt(price.minor) * BigInt(count)),
            })}
          </bdi>
        </b>
      ),
    );
  };
  return (
    <Ask
      title={text('newPlan')}
      about={free.length + held.length === 0 ? undefined : text('makeText')}
      wide
      ok={chosen.length === 0 ? text('makeEmpty') : text('makeIt', { count: chosen.length })}
      off={!online || name.trim() === ''}
      busy={isSaving}
      onOk={() => void make()}
      onClose={onClose}
      text={text}
    >
      <Input
        label={text('planName')}
        hint={text('planNameHint')}
        required
        maxLength={NAME_MAX}
        value={name}
        disabled={isSaving}
        onValueChange={(next) => {
          change();
          setName(next);
        }}
      />
      {free.length + held.length > 0 && (
        <ul className={ROWS}>
          {free.map(freeRow)}
          {held.map(({ item, plan }) =>
            row(
              item.id,
              item,
              <Checkbox checked={false} disabled>
                {spoken(item.name, item)}
              </Checkbox>,
              named(item.name, item),
              <Badge>{text('inPlan', { plan })}</Badge>,
            ),
          )}
        </ul>
      )}
      {pair !== null && (
        <Checkbox
          checked={isPaired}
          disabled={isSaving}
          description={text('pairText')}
          onCheckedChange={(on) => {
            change();
            setPaired(on);
          }}
        >
          {text('pair', {
            first: text('implantAt', { place: at(pair.implant) }),
            second: text('bridgeAt', { place: at(pair.bridge) }),
          })}
        </Checkbox>
      )}
      {lost > 0 && (
        <Callout title={text('noFitTitle', { count: lost })}>{text('noFitText')}</Callout>
      )}
      {held.length > 0 && <Line icon="info">{text('heldLine')}</Line>}
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}
