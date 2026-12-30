// How a consent and a treatment that needs one stand, in the words of the list (slice B-02-10;
// design/screens/dental-plans/consents). A tone of its own only where something is to be done.
import type { BadgeTone } from '@shifa/ui';
import { fullDate } from '../../appointments/time.ts';
import type { Place, PlanWords } from '../plans/place.ts';
import { listed } from '../teeth/text.ts';
import type { Consent, ConsentNeed } from './data.ts';
import type { ConsentsText } from './text.ts';

export interface Standing {
  readonly tone: BadgeTone;
  readonly words: string;
}

export function consentStanding(
  text: ConsentsText,
  { state, on, photoId }: Pick<Consent, 'state' | 'on' | 'photoId'>,
): Standing {
  switch (state) {
    case 'draft':
      return { tone: 'info', words: text('stDraft') };
    case 'with_patient':
      return { tone: 'info', words: text('stWithPatient') };
    case 'signed':
      return {
        tone: 'success',
        words: text('stSigned', { date: on === null ? '' : fullDate(on) }),
      };
    case 'on_paper':
      return photoId === null
        ? { tone: 'warning', words: text('stPaperUnseen') }
        : { tone: 'success', words: text('stPaper') };
    case 'refused':
      return { tone: 'danger', words: text('stRefused') };
    case 'withdrawn':
      return { tone: 'danger', words: text('stWithdrawn') };
    case 'cancelled':
      return { tone: 'neutral', words: text('stCancelled') };
  }
}

/** Begun, and neither signed nor refused. */
export const isDraft = ({ state }: Pick<Consent, 'state'>): boolean =>
  state === 'draft' || state === 'with_patient';

/** `given`: the consent its word speaks of. */
export function needStanding(
  text: ConsentsText,
  { word, on }: Pick<ConsentNeed, 'word' | 'on'>,
  given?: Pick<Consent, 'state'>,
): Standing {
  switch (word) {
    case 'none':
      return { tone: 'warning', words: text('stNone') };
    case 'refused':
      return { tone: 'danger', words: text('stRefused') };
    case 'withdrawn':
      return { tone: 'danger', words: text('stWithdrawn') };
    case 'old':
      return { tone: 'warning', words: text('stOld') };
    case 'signed':
      return {
        tone: 'success',
        words:
          given?.state === 'on_paper'
            ? text('stPaper')
            : text('stSigned', { date: on === null ? '' : fullDate(on) }),
      };
  }
}

interface Named extends Place {
  readonly name: string;
}
/** «قلع بسيط، 18»; the name alone where it has no place yet. */
export const treatmentWords = ({ at }: Pick<PlanWords, 'at'>, item: Named): string =>
  item.teeth.length === 0 && item.area === null ? item.name : listed([item.name, at(item)]);
export const treatmentsWords = (words: Pick<PlanWords, 'at'>, items: readonly Named[]): string =>
  listed(items.map((i) => treatmentWords(words, i)));

/** The same treatment at the same place, as a consent names it. */
export const isSame = (a: Named, b: Named): boolean => a.name === b.name && isSamePlace(a, b);
export const isSamePlace = (a: Place, b: Place): boolean =>
  a.area === b.area && a.teeth.join() === b.teeth.join();
