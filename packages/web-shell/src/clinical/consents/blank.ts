// «موافقة فارغة» made on this device without a connection (slice B-02-10; spec B-02c criterion 13): the
// clinic's own text as this page read it, under the clinic's name, to be signed by hand. It has no number
// and is no document: the server knows nothing of it until its photo is attached to a consent there.
import type { PageData } from '../../print/document-page.ts';
import type { ConsentNeed } from './data.ts';
import { currentOf, type KindTexts } from './data.ts';

type Consent = NonNullable<PageData['consent']>;
type Treatment = Consent['items'][number];

export function blankPage({
  texts,
  clinic,
  doctor,
  patient,
  item,
  day,
  zone,
}: {
  /** Of the kind the work needs. */
  texts: KindTexts | undefined;
  clinic: string;
  doctor: string;
  patient: PageData['patient'];
  item: Pick<ConsentNeed, 'name' | 'teeth' | 'area'>;
  /** Today, where the clinic is. */
  day: string;
  zone: string;
}): PageData | null {
  if (texts === undefined) return null;
  const own = currentOf(texts);
  const words: Consent['text'] = own
    ? {
        source: 'clinic',
        version: String(own.version),
        ...{ title: own.title, parts: own.parts, statement: own.statement },
      }
    : texts.shifa;
  if (words === null) return null;
  const treatment: Treatment = { name: item.name, teeth: [...item.teeth], area: item.area };
  return {
    kind: 'dental_consent',
    clinic: {
      ...{ name: clinic, secondLine: null, footer: null, address: null, phones: [], logo: null },
    },
    doctor: { title: 'dr', name: doctor, specialty: null, licence: null },
    patient,
    content: { lines: [], advice: null },
    ...{ report: null, mouth: null, offer: null, diagnosis: null, customFields: [] },
    consent: {
      ...{ kind: texts.kind, text: words, items: [treatment], line: null, how: 'blank' },
      ...{ signedBy: null, signedAt: null, signedOn: null, presentName: null, reason: null },
    },
    ...{ signing: 'hand', stamped: false, issuedOn: day },
    layout: {
      ...{ paper: 'a4', header: 'system', topMm: 35, bottomMm: 20, logo: 'right', text: 'normal' },
      fileNumber: true,
    },
    ...{ layoutVersion: 0, template: { url: 'shifa:print/dental-consent', version: 1 } },
    ...{ number: null, replacesNumber: null, mark: null, timeZone: zone },
  };
}
