// The words of the dental chart (slice B-01-05): the namespace `dental` of @shifa/i18n, typed by its
// keys, and what is said of a record, of what was done with it, and of what could not be done. One
// place for the visit, the patient's chart, the tray and the question before signing out.
import type { Schemas } from '@shifa/api-client-ts';
import {
  type Area,
  type Detail,
  type ExtractionReason,
  ITEM_RULES,
  type Mouth,
  type Place,
  type Refusal,
  type Role,
  type Said,
  type Surface,
  type ToothHeld,
  type ToothValues,
} from '@shifa/dental-chart';
import type { DentalKey } from '@shifa/i18n';
import { itemName, type Say, surfaceName } from '@shifa/mouth';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { fullDate } from '../../appointments/time.ts';
import type { Draft } from './command.ts';

export type DentalText = (key: DentalKey, values?: Record<string, unknown>) => string;
export function useDentalText(): DentalText {
  const { t } = useTranslation('dental');
  return useMemo<DentalText>(() => (key, values) => t(key, values ?? {}), [t]);
}
/** For the words @shifa/mouth makes, whose keys are the same namespace's. */
export const sayOf = (text: DentalText): Say => text as Say;

export const listed = (words: readonly string[]) => words.filter((w) => w !== '').join('، ');

export const surfacesWords = (text: DentalText, n: number, surfaces: readonly Surface[]) =>
  listed(surfaces.map((s) => surfaceName(sayOf(text), n, s)));
export const areaWord = (text: DentalText, area: Area) => text(`area_${area}`);
export const teethWords = (text: DentalText, teeth: readonly number[]) =>
  teeth.length === 1
    ? text('toothShort', { number: String(teeth[0]) })
    : text('teethShort', { numbers: teeth.join('، ') });
/** «24 – 25 – 26». */
export const bridgeTeeth = (teeth: readonly (number | null)[]) => teeth.join(' – ');

export function placeWords(text: DentalText, { tooth, beside, area }: Place): string {
  if (area !== null) return areaWord(text, area);
  if (tooth === null) return text('whole');
  const number = String(tooth);
  return beside ? text('besideShort', { number }) : text('toothShort', { number });
}

export function detailWord(text: DentalText, item: ToothValues['item'], detail: string): string {
  // A crown is not of the gender of a filling.
  const isMasculine = item === 'crown' || item === 'bridge';
  if (detail === 'temporary' && isMasculine) return text('detailTemporaryCrown');
  return text(`detail_${detail as Detail}`);
}
type Named = Pick<ToothValues, 'item' | 'status'> & Partial<Pick<ToothValues, 'detail'>>;
/** What it is, without where it stands. */
export function nameOf(text: DentalText, { item, status, detail }: Named): string {
  if (item === 'scaling') return text('wideScaling');
  if (item === 'denture') {
    if (detail === 'full') return text('wideFull');
    return text(detail === 'partial' ? 'widePartial' : 'wideDenture');
  }
  return itemName(sayOf(text), item, status === 'planned');
}
/** «تاج (مخطط له)». */
export const planName = (text: DentalText, values: Named) =>
  values.status === 'planned'
    ? text('itemPlanned', { item: nameOf(text, values) })
    : nameOf(text, values);

const ASKS = {
  caries: 'ask_caries',
  filling: 'ask_filling',
  crown: 'ask_crown',
  bridge: 'ask_bridge',
  veneer: 'ask_veneer',
  fracture: 'ask_fracture',
  mobility: 'ask_mobility',
  impacted: 'ask_impacted',
  post_core: 'ask_post_core',
} as const satisfies Partial<Record<ToothValues['item'], DentalKey>>;
/** What more can be said of an item («المادة»), and its answers; null: nothing. */
export function detailsOf(text: DentalText, item: ToothValues['item']) {
  const key = item in ASKS ? ASKS[item as keyof typeof ASKS] : null;
  const answers = ITEM_RULES[item].details ?? [];
  return key === null || answers.length === 0 ? null : { ask: text(key), answers };
}
export const reasonWords = (
  text: DentalText,
  { reason, reasonText }: Pick<ToothValues, 'reason' | 'reasonText'>,
) => reasonText ?? (reason === null ? '' : text(`reason_${reason as ExtractionReason}`));

/** «المادة: كومبوزيت · السبب: …». */
export function saidWords(text: DentalText, values: ToothValues): string[] {
  const detail =
    values.detailText ??
    (values.detail === null || values.item === 'denture'
      ? null
      : detailWord(text, values.item, values.detail));
  const ask = detailsOf(text, values.item)?.ask;
  const reason = reasonWords(text, values);
  return [
    ...(detail === null ? [] : [ask === undefined ? detail : `${ask}: ${detail}`]),
    ...(reason === '' ? [] : [text('reasonLine', { reason })]),
  ];
}

/** How a record stands: «مخطط له», «تم هنا 19/06/2024». */
export function statusWords(text: DentalText, values: ToothValues, since: string): string {
  const date = fullDate(values.doneOn ?? since);
  switch (values.status) {
    case 'planned':
      return text(values.referred ? 'statusReferred' : 'statusPlanned');
    case 'done_here':
      return text('statusDoneHere', { date });
    case 'elsewhere':
      return values.doneOn === null
        ? text('statusElsewhere')
        : text('statusDoneElsewhere', { date });
    case 'here_before':
      return text('statusHereBefore');
    case 'existing':
      return text('statusExisting');
    case 'finding':
      return text('statusFound', { date });
  }
}
export const roleWord = (text: DentalText, role: Role) => text(`role_${role}`);

const recordIn = (mouth: Mouth | null, id: string): ToothHeld | undefined =>
  mouth?.records.find((r) => r.id === id);
/** «السن 46، نخر»: a record as it is told in a line; without the mouth only its tooth is known. */
function recordWords(text: DentalText, mouth: Mouth | null, id: string, teeth: readonly number[]) {
  const record = recordIn(mouth, id);
  if (record) return listed([placeWords(text, record), nameOf(text, record.values)]);
  const word = [...(mouth?.notes ?? []), ...(mouth?.diagnoses ?? [])].find((r) => r.id === id);
  const n = word?.tooth ?? teeth.find((t) => t !== 0);
  if (n === undefined) return text('didMouth');
  const number = String(n);
  if (word?.subject === 'note') return text('didNote', { number });
  if (word?.subject === 'diagnosis')
    return text('didDiagnosis', { number, text: word.values.text });
  return text('didRecord', { number });
}

function changeWords(text: DentalText, item: ToothValues['item'] | undefined, said: Partial<Said>) {
  const { status, detail, detailText, referred, doneOn } = said;
  const own: string[] = [];
  if (detailText) own.push(detailText);
  else if (detail && item) own.push(detailWord(text, item, detail));
  if (referred !== undefined) own.push(text(referred ? 'didReferred' : 'didHere'));
  if (status === 'done_here') {
    own.push(doneOn ? text('statusDoneHere', { date: fullDate(doneOn) }) : text('doneToday'));
  } else if (status === 'here_before') own.push(text('statusHereBefore'));
  else if (status === 'elsewhere') own.push(text('statusElsewhere'));
  const reason = reasonWords(text, {
    reason: said.reason ?? null,
    reasonText: said.reasonText ?? null,
  });
  if (reason !== '') own.push(text('reasonLine', { reason }));
  return listed(own);
}

/** What was done, without «سُجّل». `teeth`: those it touches. */
export function draftWords(
  text: DentalText,
  draft: Draft,
  mouth: Mouth | null,
  teeth: readonly number[] = [],
): string {
  switch (draft.kind) {
    case 'add': {
      const { item, said, parts } = draft;
      const values = { item, status: said.status ?? 'existing', detail: said.detail ?? null };
      const [first] = parts;
      if (first?.area) {
        const what = { item: listed([nameOf(text, values), areaWord(text, first.area)]) };
        if (values.status === 'planned') return text('itemPlanned', what);
        return text(values.status === 'done_here' ? 'wideToday' : 'wideThere', what);
      }
      const on = parts.flatMap((p) => p.tooth ?? []);
      if (item === 'bridge') {
        const what = text('didBridge', { teeth: bridgeTeeth(on) });
        return values.status === 'planned' ? text('itemPlanned', { item: what }) : what;
      }
      return listed([
        teethWords(text, on),
        planName(text, values),
        surfacesWords(text, on[0] ?? 0, said.surfaces ?? []),
      ]);
    }
    case 'change': {
      const what = recordWords(text, mouth, draft.recordId, teeth);
      const said = changeWords(text, recordIn(mouth, draft.recordId)?.values.item, draft.said);
      return said === '' ? what : `${what}: ${said}`;
    }
    case 'mark_done': {
      const what = recordWords(text, mouth, draft.recordId, teeth);
      if (recordIn(mouth, draft.recordId)?.values.referred)
        return text('didDoneElsewhere', { what });
      return draft.doneOn === null
        ? text('didDone', { what })
        : text('didDoneOn', { what, date: fullDate(draft.doneOn) });
    }
    case 'mark_wrong':
      return text('didWrong', { what: recordWords(text, mouth, draft.recordId, teeth) });
    case 'remove':
    case 'set_aside':
      return text('didRemoved', { what: recordWords(text, mouth, draft.recordId, teeth) });
    case 'undo':
      return `${text('undo')}: ${recordWords(text, mouth, draft.recordId, teeth)}`;
    case 'note':
      return text('didNote', { number: String(draft.tooth) });
    case 'diagnosis': {
      const { tooth, diagnosis } = draft;
      return text('didDiagnosis', { number: String(tooth), text: diagnosis.text });
    }
    case 'dentition':
      return text('didDentition', { kind: text(`dentition_${draft.teeth.dentition}`) });
    case 'settle':
      return draft.tooth === null
        ? text('didSettledMouth')
        : text('didSettled', { number: String(draft.tooth) });
  }
}

/** Of what never arrived, whole: the words of a note stand nowhere else. */
export const leftWords = (...said: Parameters<typeof draftWords>): string => {
  const [, draft] = said;
  return draft.kind === 'note' ? `${draftWords(...said)}: ${draft.text}` : draftWords(...said);
};
/** The line after it: «سُجّل: السن 26، نخر، الإطباقي.» */
export function didLine(text: DentalText, draft: Draft, what: string): string {
  if (draft.kind !== 'add') return `${what}.`;
  return text(draft.item === 'bridge' ? 'lineBridgeDid' : 'lineRecorded', { what });
}

/** What ended, each once: a plan says that it was one, and a part of a record which part. */
export function endedWords(
  text: DentalText,
  before: Mouth,
  after: Mouth | null,
  ids: readonly string[],
): string {
  const words = before.records.flatMap((r) => {
    if (!ids.includes(r.id)) return [];
    const now = recordIn(after, r.id);
    const name = planName(text, r.values);
    if (now?.ended !== null || r.tooth === null) return [name];
    const lost = r.values.surfaces.filter((s) => !now.values.surfaces.includes(s));
    return [lost.length === 0 ? name : `${name} (${surfacesWords(text, r.tooth, lost)})`];
  });
  return listed([...new Set(words)]);
}

type AnyRefusal =
  | Refusal
  | {
      readonly code: Schemas['ToothRefusalCode'];
      readonly reason: Schemas['ToothImpossible'] | null;
      readonly tooth: number | null;
      readonly teeth: readonly number[];
    };
/** Why it was not written, without a full stop. `on`: the teeth it was meant for. */
export function whyWords(text: DentalText, refusal: AnyRefusal, on: readonly number[] = []) {
  const { code } = refusal;
  switch (code) {
    case 'impossible': {
      if (!('reason' in refusal) || refusal.reason === null) return text('whyOther');
      return text(`why_${refusal.reason}`, { tooth: String(refusal.tooth ?? on[0] ?? '') });
    }
    case 'would_end':
      return text('whyNew');
    case 'missing_reason':
      return text('whyMissingReason');
    case 'future_date':
      return text('whyFuture');
    case 'already_ended':
      return text('whyEnded');
    case 'forbidden':
      return text('whyForbidden');
    case 'earlier_refused':
    case 'earlier_missing':
      return text('whyEarlier');
    // The two that are asked back are only answered to a command that asks (B-02-08, B-02-10).
    case 'command_id_taken':
    case 'needs_charge':
    case 'needs_consent_answer':
    case 'stale_tooth':
    case 'unknown_diagnosis':
    case 'visit_signed':
      return text('whyOther');
  }
}
