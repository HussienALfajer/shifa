// The words of issued documents (slice A-08-06): the `documents` namespace of @shifa/i18n, the names
// of the kinds, and a number and a time as every screen of them says it.
import type { Schemas } from '@shifa/api-client-ts';
import type { DocumentsKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { dayIn, fullDate, wallClock } from '../../appointments/time.ts';

export type DocumentHead = Schemas['DocumentHead'];
export type DocumentKind = DocumentHead['kind'];
export type DocumentText = (key: DocumentsKey, values?: Record<string, unknown>) => string;

/** `kind`: of the document spoken of, for «صدرت الوصفة» and «صدر التقرير». */
export function useDocumentText(kind: DocumentKind = 'prescription'): DocumentText {
  const { t } = useTranslation('documents');
  // «المخطط» and «العرض» are masculine, as «التقرير», and «الموافقة» feminine, as «الوصفة»: the words have
  // two forms, not one for each kind.
  const form =
    kind === 'dental_chart' || kind === 'dental_offer'
      ? 'medical_report'
      : kind === 'dental_consent'
        ? 'prescription'
        : kind;
  return (key, values) => t(key, { kind: form, ...values });
}

/** «وصفة» in a list. */
export const NOUN = {
  prescription: 'nounPrescription',
  sick_leave: 'nounSickLeave',
  medical_report: 'nounReport',
  referral: 'nounReferral',
  dental_chart: 'nounTeeth',
  dental_offer: 'nounOffer',
  dental_consent: 'nounConsent',
} as const satisfies Record<DocumentKind, DocumentsKey>;
/** «الوصفة» as a title. */
const THE_NOUN = {
  prescription: 'thePrescription',
  sick_leave: 'theSickLeave',
  medical_report: 'theReport',
  referral: 'theReferral',
  dental_chart: 'theTeeth',
  dental_offer: 'theOffer',
  dental_consent: 'theConsent',
} as const satisfies Record<DocumentKind, DocumentsKey>;

/** A number stays left to right among Arabic letters. */
export const numberWords = (number: string) => `\u2066${number}\u2069`;
export const listTitle = (text: DocumentText, { kind, number }: DocumentHead) =>
  `${text(NOUN[kind])} ${numberWords(number)}`;
export const documentTitle = (text: DocumentText, { kind, number }: DocumentHead) =>
  `${text(THE_NOUN[kind])} ${numberWords(number)}`;

/** The drugs as the server names them; «شراب مهدئ 120 mg/5 ml» keeps its Latin end in its own order. */
export const drugsLine = (names: readonly string[]) =>
  names
    .map((name) =>
      name.replace(/[A-Za-z0-9][^\p{Script=Arabic}]*$/u, (latin) => numberWords(latin.trim())),
    )
    .join('، ');

export const REASON = {
  wrong_content: 'reasonWrongContent',
  wrong_dates: 'reasonWrongDates',
  wrong_patient: 'reasonWrongPatient',
  other: 'reasonOther',
} as const satisfies Record<NonNullable<DocumentHead['cancelled']>['reasonKey'], DocumentsKey>;

export const reasonWords = (
  text: DocumentText,
  { note, reasonKey }: NonNullable<DocumentHead['cancelled']>,
) => note ?? text(REASON[reasonKey]);

export const momentIn = (at: string, zone: string) =>
  `${fullDate(dayIn(at, zone))} ${wallClock(at, zone)}`;
