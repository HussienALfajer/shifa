// «إضافة علاج إلى الخطة» and «بديل عن…» (slice B-02-03; spec B-02a criteria 5, 7; design/screens/dental-plans/
// add, add-outside): from the clinic's priced list. What stands on a tooth is planned on it as well, in
// a visit; outside one the plan takes only what was planned before.
import { PLAN_LIMITS } from '@shifa/dental-plans';
import { Callout, Combobox, NumberInput, Radio, RadioGroup } from '@shifa/ui';
import { useMemo, useRef, useState } from 'react';
import type { Alert } from '../alerts.tsx';
import type { Draft } from '../teeth/command.ts';
import { whyWords } from '../teeth/text.ts';
import type { TeethPage } from '../teeth/use-teeth.ts';
import { PlaceFields } from './add-fields.tsx';
import {
  asksOf,
  besideGap,
  type Found,
  findPlace,
  fitOf,
  fitsSame,
  NOTHING,
  saysAnother,
  type Typed,
} from './add-place.ts';
import { Ask, Line } from './ask.tsx';
import type { PatientPlans, Treatment } from './data.ts';
import {
  added,
  beside,
  type Edit,
  editOf,
  type ItemInput,
  type Plan,
  type PlanItem,
} from './draft.ts';
import type { PlanWords } from './place.ts';
import { type Said, SaidCallout } from './said.tsx';
import type { PlansPage } from './use-plans.ts';
import { groupWord, perWord } from './words.ts';

export interface AddProps {
  page: PlansPage;
  plan: Plan;
  data: PatientPlans;
  /** The treatment this one is another way for. */
  instead: PlanItem | null;
  /** The teeth of an open visit; null: outside one, where nothing new goes on a tooth. */
  teeth: TeethPage | null;
  alerts: readonly Alert[];
  words: PlanWords;
  online: boolean;
  onClose: () => void;
}
const LIST = 'list';
interface Kept extends Pick<PlanItem, 'teeth' | 'area'> {
  readonly what: string;
  readonly recordIds: string[];
}
type Opened = Pick<Extract<Draft, { kind: 'change' }>, 'recordId' | 'said'>;

export function AddDialog(props: AddProps) {
  const { page, plan, data, instead, teeth, alerts, words, online, onClose } = props;
  const { text, money, at, teeth: say } = words;
  const mouth = teeth?.view.mouth ?? null;
  const [itemId] = useState(() => crypto.randomUUID());
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [typed, setTyped] = useState<Typed>(NOTHING);
  const [from, setFrom] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(1);
  const [said, setSaid] = useState<Said | null>(null);
  const [isSaving, setSaving] = useState(false);
  /** What went on the teeth already: another press does not plan it twice. */
  const [kept, setKept] = useState<Kept | null>(null);
  /** Materials taken back from the teeth for a choice that is not in the plan yet. */
  const opening = useRef<Opened[]>([]);
  const [hasOpened, setOpened] = useState(false);
  /** The change as it was sent: another press after a lost answer sends the same. */
  const sent = useRef<{ what: string; edit: Edit } | null>(null);

  // The same way twice for one place is no choice, but for a bridge, which may be longer.
  const group = plan.offer === null ? plan.items : [...(plan.draftOf?.items ?? []), ...plan.items];
  const ways = new Set(
    instead === null
      ? []
      : group
          .filter((i) =>
            instead.choice === null
              ? i.id === instead.id
              : i.choice?.groupId === instead.choice.groupId,
          )
          .map((i) => i.serviceId),
  );
  const listed = data.treatments.filter(
    (t) => !ways.has(t.serviceId) || fitOf(t)?.item === 'bridge',
  );
  const treatment = listed.find((t) => t.serviceId === serviceId) ?? null;
  const asks = treatment === null ? 'nothing' : asksOf(treatment);
  const isSame =
    treatment !== null &&
    instead !== null &&
    asks !== 'nothing' &&
    fitsSame(treatment, instead, { mouth, treatments: data.treatments });
  const free =
    treatment === null || isSame
      ? []
      : data.free.filter((f) => f.serviceIds.includes(treatment.serviceId));
  // On the teeth of a visit it is asked by its tooth; else what is planned before is offered to choose.
  const picks = free.length > 0 && (asks === 'nothing' || mouth === null);
  const pick = from ?? (asks === 'nothing' ? LIST : (free[0]?.recordIds[0] ?? null));
  const picked = picks ? (free.find((f) => f.recordIds[0] === pick) ?? null) : null;
  const isOutside = asks !== 'nothing' && !isSame && mouth === null && free.length === 0;
  const gap = useMemo(
    () => (instead !== null && instead.teeth.length === 1 ? instead.teeth : []),
    [instead],
  );
  const found = useMemo<Found | null>(() => {
    if (treatment === null || teeth === null || mouth === null) return null;
    if (asks === 'nothing' || isSame) return null;
    return findPlace({ ...{ treatment, typed, mouth, data, gap, words }, saver: teeth.saver });
  }, [treatment, teeth, mouth, asks, isSame, typed, data, gap, words]);

  const asking = treatment === null ? '' : JSON.stringify([treatment.serviceId, typed]);
  // On the teeth since a press whose answer was lost: only the plan still waits for it.
  const own = kept?.what === asking ? kept : null;
  const place = own === null ? found : null;
  const isOpening = isSame && mouth !== null && saysAnother(treatment, instead, mouth) !== null;

  const choose = (next: string | null) => {
    const to = listed.find((t) => t.serviceId === next);
    setServiceId(next);
    setSaid(null);
    setFrom(null);
    setCount(1);
    const [one] = instead?.teeth ?? [];
    const ends =
      to !== undefined && asksOf(to) === 'bridge' && mouth !== null && gap[0] !== undefined
        ? besideGap(mouth, gap[0])
        : null;
    if (ends !== null) setTyped({ ...NOTHING, tooth: ends[0], to: ends[1] });
    else
      setTyped(
        one === undefined || gap.length === 0 ? NOTHING : { ...NOTHING, tooth: String(one) },
      );
  };
  const tell = (patch: Partial<Typed>) => {
    setSaid(null);
    setTyped({ ...typed, ...patch });
  };

  const isReady =
    treatment !== null &&
    !isOutside &&
    (asks === 'nothing'
      ? picked !== null || (count !== null && count >= 1 && count <= PLAN_LIMITS.count)
      : isSame ||
        own !== null ||
        (picks ? picked !== null : found?.kind === 'planned' || found?.kind === 'new'));

  /** Plans it on the teeth first; null: it was not, and why is said. */
  async function recordIds(of: Treatment): Promise<string[] | null> {
    if (picked !== null) return picked.recordIds;
    if (asks === 'nothing') return [];
    if (isSame) return (await opened(of, instead)) ? instead.recordIds : null;
    if (own !== null) return (await reached()) ? own.recordIds : null;
    if (found?.kind === 'planned') return found.record.recordIds;
    if (found?.kind !== 'new' || teeth === null) return null;
    const out = teeth.saver.write(found.draft);
    if (!('done' in out)) {
      const why =
        'held' in out
          ? say('whyHeld', { teeth: out.held.join('، ') })
          : `${whyWords(say, out.refused, found.teeth)}.`;
      setSaid({ tone: 'danger', title: text('notRecordedTitle'), words: why });
      return null;
    }
    const recordIds = found.draft.parts.map((p) => p.recordId);
    setKept({ what: asking, recordIds, teeth: [...found.teeth], area: found.area });
    return (await reached()) ? recordIds : null;
  }
  /** What was planned on the teeth is on the server: a plan holds nothing the server does not have. */
  async function reached(): Promise<boolean> {
    const end = await teeth?.saver.flush();
    if (end === 'saved') return true;
    if (end === 'failed')
      setSaid({
        tone: 'danger',
        title: text('notSavedTitle'),
        words: text('notSavedText'),
        isLost: true,
      });
    else {
      setKept(null);
      setSaid({ tone: 'danger', title: text('notRecordedTitle'), words: text('refusedChanged') });
    }
    return false;
  }
  /** The record says a material that the other way does not have: until the patient chooses, none. */
  async function opened(of: Treatment, item: PlanItem): Promise<boolean> {
    if (teeth === null) return true;
    let changed = 0;
    while (changed < item.recordIds.length) {
      const now = teeth.saver.view().mouth;
      const recordId = now === null ? null : saysAnother(of, item, now);
      if (recordId === null) break;
      const was = now?.records.find((r) => r.id === recordId)?.values;
      const open = { detail: null, detailText: null };
      const out = teeth.saver.write({ kind: 'change', recordId, said: open, ends: [] });
      if (!('done' in out)) break;
      if (was)
        opening.current.push({
          recordId,
          said: { detail: was.detail, detailText: was.detailText },
        });
      changed += 1;
      setOpened(true);
    }
    return changed > 0 ? reached() : true;
  }
  /** The other way did not go into the plan: the teeth say their material again. */
  function closeAgain() {
    for (const one of opening.current.splice(0))
      teeth?.saver.write({ kind: 'change', ...one, ends: [] });
    setOpened(false);
  }
  /** «إلغاء»: what was asked before a lost answer may be in the plan all the same; else nothing of it stays. */
  async function leave() {
    onClose();
    if (opening.current.length === 0) return;
    const now = sent.current === null ? null : await page.reread();
    const isIn = now?.plans.some((p) =>
      [...p.items, ...(p.draftOf?.items ?? [])].some((i) => i.id === itemId),
    );
    if (isIn !== true) closeAgain();
  }

  async function save() {
    if (treatment === null) return;
    setSaid(null);
    setSaving(true);
    const ids = await recordIds(treatment);
    if (ids !== null) {
      const planned =
        picked ??
        own ??
        (found?.kind === 'planned' ? found.record : found?.kind === 'new' ? found : null);
      const where = at({
        teeth: isSame ? instead.teeth : (planned?.teeth ?? []),
        area: isSame ? instead.area : (planned?.area ?? null),
        per: treatment.dental.per,
      });
      const item: ItemInput = {
        ...{ id: itemId, serviceId: treatment.serviceId, recordIds: ids, phase: 0 },
        ...{ discount: null, choice: null },
        ...(ids.length === 0 ? { count: treatment.dental.per === 'visit' ? (count ?? 1) : 1 } : {}),
      };
      const what = JSON.stringify([plan.version, item]);
      if (sent.current?.what !== what) {
        const now = editOf(plan);
        const edit = instead === null ? added(now, item) : beside(now, instead.id, item);
        sent.current = { what, edit };
      }
      const did = text(instead === null ? 'didAdd' : 'didInstead', {
        ...(instead === null
          ? { name: treatment.name, at: where }
          : { name: instead.name, at: at(instead) }),
      });
      const end = await page.save(plan, sent.current.edit, did);
      if (end.kind === 'told' || (end.kind === 'said' && end.said.isLost !== true)) closeAgain();
      if (end.kind === 'said') {
        const isElsewhere = end.refused?.code === 'record_changed' && mouth === null;
        setSaid(
          isElsewhere
            ? { tone: 'warning', title: text('outsideTitle'), words: text('outsideText') }
            : end.said,
        );
      } else onClose();
    }
    setSaving(false);
  }

  return (
    <Ask
      title={
        instead === null
          ? text('addTitle')
          : text('insteadTitle', { name: instead.name, at: at(instead) })
      }
      about={
        instead === null ? text('addText') : text('insteadText', { max: PLAN_LIMITS.choices.max })
      }
      ok={text(instead === null ? 'addOk' : 'insteadOk')}
      off={!isReady || !online}
      busy={isSaving}
      onOk={() => void save()}
      onClose={() => void leave()}
      text={text}
    >
      <Combobox
        label={text('treatment')}
        placeholder={text('treatmentSearch')}
        emptyMessage={text('treatmentNone')}
        items={listed.map((t) => {
          const about = {
            group: groupWord(text, t.dental),
            per: perWord(text, t.dental.per),
          };
          return {
            value: t.serviceId,
            label: t.name,
            description: t.price
              ? text('treatmentAbout', { ...about, price: money(t.price) })
              : text('treatmentAboutNoPrice', about),
          };
        })}
        value={serviceId}
        // The teeth were made ready for this one: it is tried again, or given up.
        disabled={isSaving || hasOpened}
        onValueChange={choose}
      />
      {isSame && (
        <Line icon="info">{text(isOpening || hasOpened ? 'sameOpened' : 'toothPlanned')}</Line>
      )}
      {isOutside && (
        <Callout tone="warning" title={text('outsideTitle')}>
          {text('outsideText')}
        </Callout>
      )}
      {picks && (
        <RadioGroup
          label={text('plannedHere')}
          value={pick}
          disabled={isSaving}
          onValueChange={(next) => {
            setSaid(null);
            setFrom(next);
          }}
        >
          {free.map((f) => (
            <Radio
              key={f.recordIds[0]}
              value={f.recordIds[0] ?? ''}
              description={words.where(f) === '' ? undefined : words.where(f)}
            >
              {at(f)}
            </Radio>
          ))}
          {asks === 'nothing' && <Radio value={LIST}>{text('plannedOr')}</Radio>}
        </RadioGroup>
      )}
      {asks === 'nothing' && picked === null && treatment?.dental.per === 'visit' && (
        <NumberInput
          label={text('howMany')}
          min={1}
          max={PLAN_LIMITS.count}
          value={count}
          disabled={isSaving}
          onValueChange={setCount}
        />
      )}
      {asks !== 'nothing' && !isSame && !picks && !isOutside && treatment !== null && (
        <PlaceFields
          {...{ treatment, asks, typed, tell, alerts, words }}
          found={place}
          disabled={isSaving}
        />
      )}
      {place?.kind === 'wrong' && place.at === 'place' && (
        <Callout tone="warning">{place.why}</Callout>
      )}
      {place?.kind === 'new' && place.ends.length > 0 && (
        <Callout tone="warning" title={say('endsWith')}>
          {place.ends.join('، ')}
        </Callout>
      )}
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}
