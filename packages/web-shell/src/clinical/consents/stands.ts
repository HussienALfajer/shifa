// How the consent to a work stands, as the question at «تم اليوم» tells it (slice B-02-10; spec B-02c
// criteria 12, 13; design/screens/dental-plans/warn*): in words from the consents this page read, and
// without a connection what they say in the stead of the server.
import type { Item } from '@shifa/dental-chart';
import {
  type ConsentDone,
  type ConsentGiven,
  consentFor,
  consentKindOf,
  consentMonths,
  consentUntil,
} from '@shifa/dental-plans';
import { fullDate } from '../../appointments/time.ts';
import type { PlanWords } from '../plans/place.ts';
import { type Draft, isWork } from '../teeth/command.ts';
import type { AskedConsent, TeethView } from '../teeth/teeth-view.ts';
import { listed, nameOf } from '../teeth/text.ts';
import type { Consent, ConsentNeed, PatientConsents } from './data.ts';
import type { ConsentsText } from './text.ts';
import { treatmentWords } from './words.ts';

/** The records a work is of. */
export const recordsOf = (draft: Draft): readonly string[] => {
  if (draft.kind === 'add') return draft.parts.map((p) => p.recordId);
  return 'recordId' in draft ? [draft.recordId] : [];
};
export const needOf = (
  data: Pick<PatientConsents, 'needs'> | undefined,
  recordIds: readonly string[],
): ConsentNeed | null =>
  data?.needs.find((n) => n.recordIds.some((id) => recordIds.includes(id))) ?? null;

type Mouth = TeethView['mouth'];
const recordIn = (mouth: Mouth, draft: Draft) =>
  mouth?.records.find((r) => recordsOf(draft).includes(r.id)) ?? null;
const itemOf = (mouth: Mouth, draft: Draft): Item | null =>
  (draft.kind === 'add' ? draft.item : recordIn(mouth, draft)?.values.item) ?? null;
export const kindOf = (mouth: Mouth, draft: Draft) => {
  const item = itemOf(mouth, draft);
  return item === null ? null : consentKindOf(item);
};

const momentOf = (day: string) => Date.parse(`${day}T00:00:00Z`);
const dayAfter = (day: string) => new Date(momentOf(day) + 86_400_000).toISOString().slice(0, 10);
/** What the patient said last with each consent this page read, for the rule the server has. */
const givenIn = (consents: readonly Consent[]): ConsentGiven[] =>
  consents.flatMap(({ id, kind, state, on, photoId, validUntil, items }, at): ConsentGiven[] => {
    const isPaper = state === 'on_paper' && photoId !== null;
    const said =
      state === 'refused' || state === 'withdrawn'
        ? state
        : state === 'signed' || isPaper
          ? 'signed'
          : null;
    if (said === null || on === null) return [];
    // The server gave no day for a kind that has one: whoever signed may not sign, and it covers nothing.
    if (said === 'signed' && validUntil === null && consentMonths(kind) !== null) return [];
    const named = items.map(({ teeth, area }) => ({
      ...{ planItemId: null, recordIds: [], teeth, area, kind },
    }));
    // It ends on the day the server gave it. The newest stands first in the list, of one day too.
    const adultOn = said === 'signed' && validUntil !== null ? dayAfter(validUntil) : null;
    return [{ id, kind, state: said, on, at: momentOf(on) - at, adultOn, items: named }];
  });
/** The work done here since, but what `draft` is of: a consent is used up by what it was given for. */
const doneIn = (mouth: Mouth, draft: Draft): ConsentDone[] =>
  (mouth?.records ?? []).flatMap(({ id, tooth, area, values, since }): ConsentDone[] => {
    const kind = consentKindOf(values.item);
    if (kind === null || values.status !== 'done_here' || recordsOf(draft).includes(id)) return [];
    const teeth = tooth === null ? [] : [tooth];
    return [{ planItemId: null, recordIds: [id], teeth, area, kind, at: momentOf(since) }];
  });

/** Without a connection: what this device knows on its day; null: in order, or none is needed. */
export function standsHere(
  draft: Draft,
  mouth: Mouth,
  data: PatientConsents | undefined,
  today: string,
): AskedConsent | null {
  if (!isWork(draft)) return null;
  // What was sent elsewhere is no work of the clinic.
  if (recordIn(mouth, draft)?.values.referred === true && draft.kind === 'mark_done') return null;
  const need = needOf(data, recordsOf(draft));
  if (need !== null) return need.word === 'signed' ? null : { word: need.word, on: need.on };
  const kind = kindOf(mouth, draft);
  if (kind === null) return null;
  // Its record is not one of those that were read: a consent for the same at the same place counts.
  const { teeth, area } = placeOf(mouth, draft);
  const place = { planItemId: null, recordIds: [], teeth, area };
  const { word, consent } = consentFor({ ...place, kind }, givenIn(data?.consents ?? []), {
    ...{ done: doneIn(mouth, draft), today },
  });
  return word === 'signed' ? null : { word, on: consent?.on ?? null };
}
/** Of its records, else of the parts it adds. */
function placeOf(mouth: Mouth, draft: Draft): Pick<ConsentNeed, 'teeth' | 'area'> {
  const ids = recordsOf(draft);
  const records = mouth?.records.filter((r) => ids.includes(r.id)) ?? [];
  const parts = records.length === 0 && draft.kind === 'add' ? draft.parts : records;
  return { teeth: parts.flatMap((p) => p.tooth ?? []), area: parts[0]?.area ?? null };
}

/** Work that is done as a consent signed after it names it: the list has only what is to be done. */
export function doneWork(
  { teeth }: Pick<PlanWords, 'teeth'>,
  draft: Draft,
  mouth: Mouth,
  /** Which consent it needs, where the server said it: the owner may have changed what the price list
   * asks for. */
  kind?: ConsentNeed['kind'],
): ConsentNeed {
  const ids = recordsOf(draft);
  const records = mouth?.records.filter((r) => ids.includes(r.id)) ?? [];
  const [first] = records;
  return {
    ...{ planItemId: null, planName: null, recordIds: [...ids], consentId: null },
    ...{ word: 'none', on: null, kind: kind ?? kindOf(mouth, draft) ?? 'general' },
    name: first === undefined ? '' : nameOf(teeth, asWork(first.values)),
    ...placeOf(mouth, draft),
  };
}

/** What is done, not what is left in the mouth: «قلع», where the chart says «مقلوع» once it is. */
const asWork = <V extends { status: string }>(values: V) =>
  ({ ...values, status: 'planned' }) as const;

/** «معالجة لبّية، السن 46», in the word the chart has beside it; of a plan, «قلع بسيط، 18», in the plan's. */
export function workWords(
  { at, teeth }: Pick<PlanWords, 'at' | 'teeth'>,
  { need, draft, mouth }: { need: ConsentNeed | null; draft: Draft; mouth: Mouth },
  text: ConsentsText,
): string {
  const place = (of: Pick<ConsentNeed, 'teeth' | 'area'>) => {
    const [first] = of.teeth;
    if (of.teeth.length === 1 && first !== undefined)
      return teeth('toothShort', { number: String(first) });
    return of.teeth.length === 0 && of.area === null ? '' : at(of);
  };
  const named = (name: string, of: Pick<ConsentNeed, 'teeth' | 'area'>) =>
    listed([name, place(of)].filter((w) => w !== ''));
  const record = recordIn(mouth, draft);
  if (need !== null && (need.planItemId !== null || record === null))
    return treatmentWords({ at }, need);
  if (record === null) return text('askThisWork');
  const { tooth, area, values } = record;
  return named(
    nameOf(teeth, asWork(values)),
    need ?? { teeth: tooth === null ? [] : [tooth], area },
  );
}

export interface StandsWords {
  readonly title: string;
  readonly about: string;
  /** What is kept with the treatment when it goes on. */
  readonly kept: string;
}
export function standsWords(
  text: ConsentsText,
  {
    stands: { word, on },
    given,
    what,
    age,
    isOffline,
  }: {
    stands: AskedConsent;
    /** The consent it speaks of, where this page read it. */
    given: Consent | null;
    what: string;
    /** The patient's, in years. */
    age: number;
    isOffline: boolean;
  },
): StandsWords {
  const date = on === null ? '' : fullDate(on);
  switch (word) {
    case 'none':
      return isOffline
        ? {
            title: text('askOffline', { what }),
            about: text('askOfflineText'),
            kept: text('keptOffline'),
          }
        : { title: text('askNone', { what }), about: text('askNoneText'), kept: text('keptNone') };
    case 'refused': {
      const reason = given?.state === 'refused' ? given.reason : null;
      return {
        title: text('askRefused', { what }),
        about: reason ? text('askRefusedSaid', { date, reason }) : text('askRefusedText', { date }),
        kept: text('keptRefused'),
      };
    }
    case 'withdrawn': {
      const signed = given?.state === 'withdrawn' ? given.signedOn : null;
      const by = given?.signedBy;
      // Somebody else signed for the patient: it is they who took it back, or who know.
      if (signed && by?.relation)
        return {
          title: text('askWithdrawnKin', { what }),
          about: text('askWithdrawnBy', {
            ...{ signed: fullDate(signed), date },
            signer: text('viewSignerKin', { name: by.name, kin: text(`kin_${by.relation}`) }),
          }),
          kept: text('keptWithdrawn'),
        };
      return {
        title: text('askWithdrawn', { what }),
        about: signed
          ? text('askWithdrawnSigned', { signed: fullDate(signed), date })
          : text('askWithdrawnText', { date }),
        kept: text('keptWithdrawn'),
      };
    }
    case 'old':
      return {
        title: text('askOld', { what }),
        about: oldWords(text, { given, date, age, on }),
        kept: text('keptOld'),
      };
  }
}
/** Too long ago, or by a guardian for somebody who is an adult now. */
function oldWords(
  text: ConsentsText,
  { given, date, age, on }: { given: Consent | null; date: string; age: number; on: string | null },
): string {
  if (given === null || on === null) return text('askOldPlain', { date });
  const { kind, validUntil } = given;
  // It ended before its own time: the day the patient turned eighteen.
  if (validUntil !== null && validUntil !== consentUntil({ kind, on, adultOn: null }))
    return text('askGrownText', { date, age: String(age) });
  const months = consentMonths(kind);
  return months === null ? text('askOldPlain', { date }) : text('askOldText', { months, date });
}
