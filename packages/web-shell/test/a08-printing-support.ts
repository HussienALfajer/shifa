// Fixtures of «هوية العيادة والطباعة», «طباعتي» and «أوراق اليوم» (slice A-08-08; drawings `A08Branding`,
// `A08MyPrint`, `A08Today`): settings and a profile that a save changes as the server does, pictures sent
// by the upload protocol, today's papers. Typed from the generated client and parsed with the
// contracts by the tests that use them. Synthetic names only.
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { act } from 'react';
import { AID, BRANCH, TENANT, ZONE } from './a04-support.ts';
import { at, DIMA, SAMER } from './a05-board-support.ts';
import { a05dApi, a05dSession, one } from './a05d-support.ts';
import { type FileServer, fileServer } from './a07-files-support.ts';
import { a07Session } from './a07-visit-support.ts';
import { paper } from './a08-documents-support.ts';
import { flush, type as typeInto } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

export type PrintSettings = Schemas['PrintSettings'];
export type PrintProfile = Schemas['PrintProfile'];
export type TodayDocument = Schemas['TodayDocument'];

export const BRANDING_PAGE = '/settings/print';
export const BRANDING_API = '/api/clinic/print-settings';
export const LOGO_API = `${BRANDING_API}/logo`;
export const PROFILE_PAGE = '/account/print';
export const PROFILE_API = '/api/me/print-profile';
export const PAPERS_PAGE = '/papers';
export const TODAY_API = '/api/clinical/documents/today';
export const BLANK_API = '/api/clinical/blank-sheet';
export const SECOND_BRANCH = AID(870);

/** The smallest PNG there is, as the papers take a picture. */
const PNG_WORDS =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
export const PNG_URL = `data:image/png;base64,${PNG_WORDS}`;
export const CLEANED_URL = `${PNG_URL.slice(0, -8)}AAAAAA==`;
const pngBytes = () => Uint8Array.from(atob(PNG_WORDS), (c) => c.charCodeAt(0));
export const pngFile = (name = 'logo.png') => new File([pngBytes()], name, { type: 'image/png' });
const pictureAnswer = () => new Response(pngBytes(), { headers: { 'content-type': 'image/png' } });

const LAYOUT = paper().layout;

export const printSettings = (extra: Partial<PrintSettings> = {}): PrintSettings => ({
  branding: {
    printedName: 'عيادة تجريبية',
    secondLine: null,
    footer: 'الدوام من السبت إلى الخميس',
    showAddress: true,
    showPhones: true,
    logo: null,
  },
  layouts: { prescription: LAYOUT, report: { ...LAYOUT, paper: 'a4' } },
  branches: [
    { id: BRANCH, name: 'فرع الشهباء', secondLine: null, footer: null },
    { id: SECOND_BRANCH, name: 'فرع الجميلية', secondLine: null, footer: null },
  ],
  version: 3,
  ...extra,
});

export const printProfile = (extra: Partial<PrintProfile> = {}): PrintProfile => ({
  name: 'سامر حداد',
  title: 'dr',
  specialty: 'طب الأسرة',
  licenceKind: 'licence',
  licence: null,
  signature: null,
  stamp: null,
  defaultSigning: 'hand',
  version: 2,
  ...extra,
});

export interface PrintBench {
  api: FakeApi;
  files: FileServer;
}

/** Files are taken in chunks before the fake API sees them; the commit says what a picture is. */
function withFiles(api: FakeApi, contrast: 'ok' | 'faint'): PrintBench {
  const files = fileServer();
  files.before = (call) => {
    const id = /^POST \/files\/uploads\/([^/]+)\/commit$/.exec(call)?.[1];
    const body = id === undefined ? undefined : files.uploads.get(id)?.body;
    if (id === undefined || body === undefined) return undefined;
    return json(200, {
      fileId: id,
      mime: 'image/png',
      size: body.size,
      pages: null,
      width: 400,
      height: 200,
      hasThumbnail: false,
      ...(body.purpose === 'logo'
        ? {}
        : { previews: { original: PNG_URL, cleaned: CLEANED_URL, contrast } }),
    });
  };
  const { fetch } = api;
  api.fetch = async (request) => (await files.answer(request)) ?? fetch(request);
  return { api, files };
}

const grown = (session: SessionView, ...keys: string[]): SessionView => ({
  ...session,
  permissions: [...session.permissions, ...keys],
});

export interface BrandingBench extends PrintBench {
  settings: PrintSettings;
}

export function brandingBench(
  role: 'owner' | 'support' | 'reception' = 'owner',
  settings: PrintSettings = printSettings(),
): BrandingBench {
  const api = a05dApi(role);
  api.session = grown(
    a05dSession(role),
    ...(role === 'reception' ? [] : ['clinic.settings.manage']),
  );
  const bench: BrandingBench = { ...withFiles(api, 'ok'), settings };
  api.answers[BRANDING_API] = (body) => {
    if (body === undefined) return json(200, bench.settings);
    const sent = body as Schemas['SavePrintSettingsRequest'];
    if (sent.expectVersion !== bench.settings.version) return errorAnswer(409, 'stale');
    const { logo, ...words } = sent.branding;
    bench.settings = {
      ...bench.settings,
      branding: { ...words, logo: logo && { ...logo, width: 400, height: 200 } },
      layouts: sent.layouts,
      branches: bench.settings.branches.map((b) => ({
        ...b,
        ...sent.branches.find((s) => s.id === b.id),
      })),
      version: bench.settings.version + 1,
    };
    return json(200, bench.settings);
  };
  api.answers[LOGO_API] = pictureAnswer;
  return bench;
}

export interface ProfileBench extends PrintBench {
  profile: PrintProfile;
}

export const signingApi = (kind: 'signature' | 'stamp') => `${PROFILE_API}/images/${kind}`;
export const blankSheet = (extra: Partial<Schemas['BlankSheet']> = {}): Schemas['BlankSheet'] => {
  const { clinic, doctor, layout } = paper();
  return { clinic, doctor, layout, logo: null, ...extra };
};
const DOCTORS = [
  { memberId: SAMER.memberId, name: SAMER.name, hasSchedule: true },
  { memberId: DIMA.memberId, name: DIMA.name, hasSchedule: true },
];

export function profileBench(
  profile: PrintProfile = printProfile(),
  { doctor = true, contrast = 'ok' }: { doctor?: boolean; contrast?: 'ok' | 'faint' } = {},
): ProfileBench {
  const api = a05dApi(doctor ? 'doctor' : 'owner');
  if (doctor) api.session = a07Session('doctor');
  const bench: ProfileBench = { ...withFiles(api, contrast), profile };
  api.answers[PROFILE_API] = (body) => {
    if (body === undefined) return json(200, bench.profile);
    const { expectVersion, ...sent } = body as Schemas['SavePrintProfileRequest'];
    if (expectVersion !== bench.profile.version) return errorAnswer(409, 'stale');
    bench.profile = { ...bench.profile, ...sent, version: expectVersion + 1 };
    return json(200, bench.profile);
  };
  for (const kind of ['signature', 'stamp'] as const)
    api.answers[signingApi(kind)] = (_body, url) => {
      // The DELETE names the version it read; the GET names nothing.
      if (!url.searchParams.has('expectVersion')) return pictureAnswer();
      bench.profile = {
        ...bench.profile,
        [kind]: null,
        ...(kind === 'signature' ? { defaultSigning: 'hand' as const } : {}),
        version: bench.profile.version + 1,
      };
      return json(200, bench.profile);
    };
  api.answers['/api/scheduling/doctors'] = () => json(200, { doctors: DOCTORS });
  api.answers[BLANK_API] = () => json(200, blankSheet());
  return bench;
}

export const todayPaper = (n: number, extra: Partial<TodayDocument> = {}): TodayDocument => ({
  id: AID(880 + n),
  kind: 'prescription',
  number: `2026-00043${String(n)}`,
  patient: { displayName: 'ريم أحمد العلي', fileNumber: 10233 },
  doctorName: SAMER.name,
  issuedAt: at('10:52'),
  printed: false,
  cancelledAt: null,
  cancelledAfterPrint: false,
  recoveredAt: null,
  ...extra,
});

export interface PapersBench {
  api: FakeApi;
  papers: TodayDocument[];
}

export function papersBench(
  papers: TodayDocument[],
  { role = 'reception', holds = true }: { role?: 'reception' | 'support'; holds?: boolean } = {},
): PapersBench {
  const api = a05dApi(role);
  api.session = grown(a05dSession(role), ...(holds ? ['clinical.documents.print'] : []));
  const bench: PapersBench = { api, papers };
  api.answers[TODAY_API] = (body) => {
    const { doctorId } = body as Schemas['TodayDocumentsRequest'];
    const name = DOCTORS.find((d) => d.memberId === doctorId)?.name;
    const items = bench.papers.filter((p) => name === undefined || p.doctorName === name);
    return json(200, {
      items,
      counts: { all: items.length, waiting: 0, printed: 0, cancelled: 0 },
      doctors: DOCTORS.map(({ memberId, name: called }) => ({ memberId, name: called })),
      timeZone: ZONE,
    });
  };
  api.answers['/api/me/clinics'] = () =>
    json(200, {
      clinics: [
        {
          tenantId: TENANT,
          name: 'عيادة تجريبية',
          roles: ['receptionist'],
          tenantWide: false,
          lastActiveAt: null,
          solo: false,
          branches: [{ id: BRANCH, name: 'فرع الشهباء' }],
        },
      ],
      invitations: [],
    });
  for (const { id } of papers) paperAnswers(bench, id);
  api.answers['/api/scheduling/doctors'] = () => json(200, { doctors: DOCTORS });
  api.answers[BLANK_API] = () => json(200, blankSheet());
  return bench;
}

const change = (bench: PapersBench, id: string, extra: Partial<TodayDocument>) => {
  bench.papers = bench.papers.map((p) => (p.id === id ? { ...p, ...extra } : p));
};

/** What pressing «اطبع» and «استُردّت» on one paper answers. */
function paperAnswers(bench: PapersBench, id: string) {
  bench.api.answers[`/api/clinical/documents/${id}/prints`] = () => {
    const number = bench.papers.find((p) => p.id === id)?.number ?? null;
    change(bench, id, { printed: true });
    return json(200, {
      page: paper({ number }),
      images: { logo: null, signature: null, stamp: null },
      printedAt: at('11:04'),
    });
  };
  bench.api.answers[`/api/clinical/documents/${id}/recovered`] = () => {
    change(bench, id, { recoveredAt: at('11:10') });
    return json(
      200,
      bench.papers.find((p) => p.id === id),
    );
  };
}

/** Chooses a picture in the field named `label`. */
export async function pickPicture(label: string, file: File): Promise<void> {
  const input = one(`input[type="file"][aria-label="${label}"]`) as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await Promise.resolve();
  });
  await flush(60);
}

/** A NumberInput takes what was typed once it is left. */
export async function typeNumber(input: HTMLInputElement, value: string): Promise<void> {
  act(() => {
    input.focus();
  });
  await typeInto(input, value);
  act(() => {
    input.blur();
  });
  await flush(350);
}

/** The paper on the screen, as its page is written. */
export const sampleHtml = () => (one('[data-testid="paper"]') as HTMLIFrameElement).srcdoc;
