// Fixtures of «إصدار الوصفة» and the document viewer (slice A-08-06; drawings `A08Issue`,
// `A08Documents`): a preview, an issued document and one cancelled, a print, and a browser whose
// print pages lay themselves out (happy-dom runs no script of a page). Typed from the generated
// client and parsed with the contracts by a08-contract.test.ts. Synthetic names only.
import type { Schemas } from '@shifa/api-client-ts';
import { vi } from 'vitest';
import type { TimelineItem } from '../src/clinical/chart/data.ts';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import { at } from './a05-board-support.ts';
import { VISIT_ID, visit } from './a07-visit-support.ts';
import { content, issued, PARACETAMOL, prescription, RX_API } from './a08-prescription-support.ts';

type Head = Schemas['DocumentHead'];
type Page = Schemas['PageData'];
type View = Schemas['DocumentView'];

const PATIENT = visit().patient;
export const HEAD: Schemas['IssuedDocument'] = issued({
  storedCopy: 'ready',
  allowed: ['cancel_document', 'replace_document', 'copy_lines', 'print_document'],
});
export const documentApi = (id = HEAD.id) => `/api/clinical/documents/${id}`;
export const PREVIEW_API = `${RX_API}/preview`;
export const ISSUE_API = `${RX_API}/issue`;

export const IMAGES: Schemas['PageImages'] = { logo: null, signature: null, stamp: null };

export const paper = (extra: Partial<Page> = {}): Page => ({
  kind: 'prescription',
  clinic: {
    name: 'عيادة تجريبية',
    secondLine: null,
    footer: null,
    address: 'حلب',
    phones: ['+963210000000'],
    logo: null,
  },
  doctor: { title: 'dr', name: HEAD.doctor.name, specialty: 'طب عام', licence: null },
  patient: {
    name: PATIENT.displayName,
    age: { years: 34, months: 0, estimated: false },
    sex: PATIENT.sex,
    fileNumber: PATIENT.fileNumber,
  },
  content: { lines: [content(PARACETAMOL)], advice: null },
  report: null,
  mouth: null,
  offer: null,
  consent: null,
  diagnosis: null,
  customFields: [],
  signing: 'hand',
  stamped: false,
  issuedOn: '2026-12-03',
  layout: {
    paper: 'a5',
    header: 'system',
    topMm: 35,
    bottomMm: 20,
    logo: 'right',
    text: 'normal',
    fileNumber: true,
  },
  layoutVersion: 0,
  template: { url: 'shifa:print/prescription', version: 1 },
  number: null,
  replacesNumber: null,
  mark: null,
  timeZone: 'Asia/Damascus',
  ...extra,
});

export const preview = (
  extra: Partial<Schemas['PrescriptionPreview']> = {},
): Schemas['PrescriptionPreview'] => ({
  page: paper(),
  images: IMAGES,
  signing: { default: 'hand', imageAvailable: true },
  diagnoses: ['التهاب البلعوم الحاد'],
  safety: prescription().safety,
  incomplete: [],
  appDefault: true,
  account: 'none',
  ...extra,
});

export const CANCELLED: Head = {
  ...HEAD,
  state: 'cancelled',
  cancelled: { at: at('10:30'), reasonKey: 'wrong_content', note: 'خطأ في الجرعة' },
  allowed: ['copy_lines', 'print_document'],
};

export const documentView = (head: Head = HEAD, extra: Partial<View> = {}): View => ({
  document: head,
  release: {
    state: 'waiting_account',
    how: 'by_itself',
    at: at('10:00'),
    byName: 'د. سامر',
    openedAt: null,
    earlierOpenedAt: null,
    version: 1,
    allowed: ['hide'],
  },
  page: paper({
    number: head.number,
    mark:
      head.cancelled === null
        ? null
        : { kind: 'cancelled', printedAt: null, cancelledAt: head.cancelled.at, withdrawnOn: null },
  }),
  images: IMAGES,
  patientId: PATIENT.id,
  visitId: VISIT_ID,
  prints: [],
  medicationsAdded: [],
  ...extra,
});

export const printed = (
  printedAt = new Date().toISOString(),
  extra: Partial<Page> = {},
): Schemas['PrintedDocument'] => ({
  page: paper({ number: HEAD.number, ...extra }),
  images: IMAGES,
  printedAt,
});

/** The checkbox whose words hold `words`. */
export const boxNamed = (root: ParentNode, words: string): HTMLElement =>
  must(
    [...root.querySelectorAll<HTMLElement>('[role="checkbox"]')].find((b) =>
      b.closest('label')?.textContent.includes(words),
    ),
    `checkbox ${words}`,
  );

/** As a visit lists it. */
export const documentRow = (
  document: Head,
  drugs: string[] = ['Paracetamol 500 mg'],
): Schemas['VisitPrescription'] => ({ draft: null, document, drugs, allowed: [] });
/** As the chart's timeline lists it. */
export const documentItem = (
  document: Head,
  drugs: string[] = ['Paracetamol 500 mg'],
): TimelineItem => ({
  kind: 'document',
  at: document.issuedAt,
  visit: null,
  attachment: null,
  document,
  consent: null,
  drugs,
});
export const REPLACEMENT = {
  document: { ...HEAD, id: AID(851), number: '2026-000124' },
  ref: { id: AID(851), number: '2026-000124' },
};

/**
 * Every iframe's page says it is laid out, and `print` holds the papers sent to the printer. Undone
 * by `restore`.
 */
export function printer(ready = true) {
  const papers: string[] = [];
  const proto = HTMLIFrameElement.prototype;
  const before = must(Object.getOwnPropertyDescriptor(proto, 'contentWindow'));
  Object.defineProperty(proto, 'contentWindow', {
    configurable: true,
    get(this: HTMLIFrameElement) {
      const doc = globalThis.document.implementation.createHTMLDocument('');
      if (tray.ready) doc.documentElement.dataset['ready'] = 'true';
      return {
        document: doc,
        focus: vi.fn(),
        print: () => {
          if (tray.shut) throw new Error('the printer’s window did not open');
          papers.push(this.srcdoc);
        },
      };
    },
  });
  const tray = {
    papers,
    /** The paper is laid out. */
    ready,
    /** The browser refuses to open the printer's window. */
    shut: false,
    restore: () => {
      Object.defineProperty(proto, 'contentWindow', before);
    },
  };
  return tray;
}
