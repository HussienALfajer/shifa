// How the consent to a work stands, as the question at «تم اليوم» tells it (slice B-02-10; spec B-02c
// criteria 12, 13; design/screens/dental-plans/warn*): in words from the consents this page read, and
// without a connection what they say in the stead of the server.
import type { Item } from '@shifa/dental-chart';
import { consentKindOf, consentMonths, consentUntil } from '@shifa/dental-plans';
import { fullDate } from '../../appointments/time.ts';
import type { PlanWords } from '../plans/place.ts';
import { type Draft, isWork } from '../teeth/command.ts';
import type { AskedConsent, TeethView } from '../teeth/teeth-view.ts';
import { listed, nameOf } from '../teeth/text.ts';
import type { Consent, ConsentNeed, PatientConsents } from './data.ts';
import type { ConsentsText } from './text.ts';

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

/** Without a connection: what this device knows; null: in order, or none is needed. */
export function standsHere(
  draft: Draft,
  mouth: Mouth,
  data: PatientConsents | undefined,
): AskedConsent | null {
  if (!isWork(draft)) return null;
  // What was sent elsewhere is no work of the clinic.
  if (recordIn(mouth, draft)?.values.referred === true && draft.kind === 'mark_done') return null;
  const need = needOf(data, recordsOf(draft));
  if (need !== null) return need.word === 'signed' ? null : { word: need.word, on: need.on };
  return kindOf(mouth, draft) === null ? null : { word: 'none', on: null };
}

/** Work that is done as a consent signed after it names it: the list has only what is to be done. */
export function doneWork(
  { teeth }: Pick<PlanWords, 'teeth'>,
  draft: Draft,
  mouth: Mouth,
): ConsentNeed {
  const ids = recordsOf(draft);
  const records = mouth?.records.filter((r) => ids.includes(r.id)) ?? [];
  const [first] = records;
  return {
    ...{ planItemId: null, planName: null, recordIds: [...ids], consentId: null },
    ...{ word: 'none', on: null, kind: kindOf(mouth, draft) ?? 'general' },
    name: first === undefined ? '' : nameOf(teeth, first.values),
    teeth: records.flatMap((r) => r.tooth ?? []),
    area: first?.area ?? null,
  };
}

/** «قلع بسيط، السن 18». */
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
  if (need !== null) return named(need.name, need);
  const record = recordIn(mouth, draft);
  if (record === null) return text('askThisWork');
  const { tooth, area, values } = record;
  return named(nameOf(teeth, values), { teeth: tooth === null ? [] : [tooth], area });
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
