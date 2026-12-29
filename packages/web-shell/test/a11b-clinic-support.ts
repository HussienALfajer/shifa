// Fixtures of the clinic's side of the patient app (slice A-11b-06; `A11bAccount`, `A11bRelease`,
// `A11bIssue`, `A11bAppSettings`), typed from the contracts. Synthetic names and phones only.
import type { Schemas } from '@shifa/api-client-ts';
import { ID } from './a03-support.ts';
import { attachment as file } from './a07-files-support.ts';
import { HEAD } from './a08-documents-support.ts';

export type AppLinks = Schemas['AppLinks'];
export type AppLink = Schemas['AppLink'];
export type AppLinkCard = Schemas['AppLinkCard'];
export type Release = Schemas['Release'];
export type VisitRelease = Schemas['VisitRelease'];
export type PatientAppSettings = Schemas['PatientAppSettings'];

export const ACCOUNT_API = `/patients/${ID(43)}/app-links`;

export const link = (extra: Partial<AppLink> = {}): AppLink => ({
  id: ID(71),
  holderName: 'ريم أحمد العلي',
  phoneTail: '345',
  relation: 'self',
  since: '2026-10-12T09:00:00.000Z',
  linkedBy: { how: 'self', name: null },
  file: 'open',
  why: 'holder',
  consent: null,
  phoneChangedAt: null,
  otherPhone: false,
  version: 1,
  allowed: ['end'],
  ...extra,
});
export const SELF = link();
/** An adult's daughter, who sees the appointments until her parent agrees. */
export const DAUGHTER = link({
  id: ID(72),
  relation: 'parent',
  file: 'needs_consent',
  why: null,
  allowed: ['record_consent', 'end'],
  version: 3,
});

export const attempt: NonNullable<AppLinkCard['attempt']> = {
  id: ID(73),
  at: '2026-12-23T09:00:00.000Z',
  phoneTail: '345',
  samePhone: true,
  mismatch: 'birth_year',
};

export const account = (extra: Partial<AppLinkCard> = {}): AppLinks => {
  const items = extra.items ?? [SELF];
  return {
    linked: items.length > 0,
    count: items.length,
    card: {
      items,
      attempt: null,
      provenPhone: null,
      mergedFrom: null,
      turned18On: null,
      appQr: null,
      ...extra,
    },
  };
};
export const linksOf = (items: AppLink[]): AppLinks => account({ items });

export const release = (extra: Partial<Release> = {}): Release => ({
  state: 'hidden',
  how: null,
  at: null,
  byName: null,
  openedAt: null,
  earlierOpenedAt: null,
  version: 0,
  allowed: ['show'],
  ...extra,
});

export type IssuedDocument = Schemas['IssuedDocument'];
export const issued = (extra: Partial<IssuedDocument> = {}): IssuedDocument => ({
  ...HEAD,
  release: release(),
  ...extra,
});
export const attachment = (
  extra: Partial<Schemas['ReleasedAttachment']> = {},
): Schemas['ReleasedAttachment'] => ({ ...file(1), release: release(), ...extra });

export const visitRelease = (extra: Partial<VisitRelease> = {}): VisitRelease => ({
  summary: null,
  documents: [],
  attachments: [],
  older: [],
  account: 'linked',
  addendumAfter: null,
  teeth: null,
  ...extra,
});
/** A summary the patient sees, not opened yet. */
export const sentSummary = (
  extra: Partial<Release> = {},
): NonNullable<VisitRelease['summary']> => ({
  found: 'التهاب حلق خفيف.',
  todo: 'راحة وسوائل دافئة، والدواء كما في الوصفة.',
  followUp: 'بعد 10 أيام',
  release: release({
    state: 'shown',
    how: 'by_doctor',
    at: '2026-12-16T09:20:00.000Z',
    byName: 'د. سامر حداد',
    version: 1,
    allowed: ['edit', 'hide'],
    ...extra,
  }),
});
