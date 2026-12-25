// Fixtures of «الوصفة» (slice A-08-06; drawing `A08Prescription`, approved 2026-12-23; the screen
// contract's row of the same name): a draft in the visit of a07-visit-support.ts, whose patient has a
// recorded allergy to penicillin, and a server that keeps what is saved and checks penicillins
// against it. Typed from the generated client and parsed with the contracts by
// a08-contract.test.ts. Synthetic names only.
import type { Schemas } from '@shifa/api-client-ts';
import { instructionOf, quantityOf } from '@shifa/clinical-templates/instruction';
import type {
  Dose,
  Drug,
  LineContent,
  LineSafety,
  Prescription,
  SaveRequest,
  ServerLine,
} from '../src/clinical/prescription/model.ts';
import { AID } from './a04-support.ts';
import { at, SAMER } from './a05-board-support.ts';
import { a07Api, VISIT_ID, VISIT_PAGE, type Visit, visit } from './a07-visit-support.ts';
import { errorAnswer, type FakeApi, json } from './support.ts';

export type RxPage = Schemas['PrescriptionPage'];
export type Start = Schemas['DrugStart'];

export const RX_ID = AID(800);
export const RX_PAGE = `${VISIT_PAGE}/prescriptions/${RX_ID}`;
export const RX_API = `/api/clinical/prescriptions/${RX_ID}`;
export const START_API = '/api/clinical/drugs/start';
export const SEARCH_API = '/api/clinical/drugs/search';
export const TEMPLATES_API = '/api/me/prescription-templates';
export const LAST_API = `/api/clinical/patients/${visit().patient.id}/last-prescription`;

export const drug = (id: string, extra: Partial<Drug> = {}): Drug => ({
  source: 'platform',
  id,
  nameLatin: null,
  nameAr: null,
  strength: null,
  form: 'tablet',
  route: 'oral',
  group: null,
  tradeNames: [],
  special: false,
  state: 'active',
  ...extra,
});

export const PARACETAMOL = drug('paracetamol-500-mg-tablet', {
  nameLatin: 'Paracetamol',
  nameAr: 'باراسيتامول',
  strength: '500 mg',
  group: 'paracetamol',
  tradeNames: ['Cetamol'],
});
export const AMOXICILLIN = drug('amoxicillin-500-mg-capsule', {
  nameLatin: 'Amoxicillin',
  nameAr: 'أموكسيسيلين',
  strength: '500 mg',
  form: 'capsule',
  group: 'penicillins',
});
export const IBUPROFEN = drug('ibuprofen-400-mg-tablet', {
  nameLatin: 'Ibuprofen',
  nameAr: 'إيبوبروفين',
  strength: '400 mg',
  group: 'nsaids',
});
export const EYE_DROPS = drug(AID(820), {
  source: 'clinic',
  nameAr: 'قطرة مرطبة',
  form: 'eye_drops',
  route: 'eye',
});
export const LIST: readonly Drug[] = [PARACETAMOL, AMOXICILLIN, IBUPROFEN, EYE_DROPS];

export const dose = (extra: Partial<Dose> = {}): Dose => ({
  amount: '1',
  unit: 'tablet',
  frequency: { kind: 'perDay', value: 3 },
  asNeeded: false,
  timing: 'after',
  duration: { unit: 'day', count: 5 },
  ...extra,
});

export const CLEAR: LineSafety = {
  state: 'clear',
  cause: null,
  allergies: [],
  acknowledgement: null,
};
export const PENICILLIN: LineSafety['allergies'][number] = {
  historyItemId: AID(720),
  agent: 'بنسلين',
  reaction: 'طفح',
  severity: 'severe',
  revision: 1,
};
export const MATCH: LineSafety = {
  state: 'match',
  cause: null,
  allergies: [PENICILLIN],
  acknowledgement: null,
};
export const unchecked = (cause: NonNullable<LineSafety['cause']>): LineSafety => ({
  state: 'unchecked',
  cause,
  allergies: [],
  acknowledgement: null,
});

/** What the server says of a line, before anything is acknowledged. */
export function checked({ drug: d }: Pick<LineContent, 'drug'>): LineSafety {
  if (d === null) return unchecked('free_text');
  if (d.group === null) return unchecked('no_group');
  return d.group === 'penicillins' ? MATCH : CLEAR;
}

export function content(d: Drug | null, extra: Partial<LineContent> = {}): LineContent {
  const given = d === null ? null : dose({ unit: d.form === 'capsule' ? 'capsule' : 'tablet' });
  const line: LineContent = {
    drug: d,
    freeText: null,
    dose: given,
    quantity: given === null ? null : { value: quantityOf(given), computed: true },
    note: null,
    instruction: '',
    ...extra,
  };
  const said = line.freeText?.instruction ?? (line.dose && instructionOf(line.dose, d?.form));
  return { ...line, instruction: said ?? '' };
}

export const line = (
  n: number,
  d: Drug | null,
  extra: Partial<LineContent & Pick<ServerLine, 'safety'>> = {},
): ServerLine => {
  const { safety, ...rest } = extra;
  const said = content(d, rest);
  return {
    id: AID(800 + n),
    ...said,
    safety: safety ?? checked(said),
    duplicate: false,
    position: n,
  };
};

export const freeLineOf = (n: number, name: string, instruction: string): ServerLine =>
  line(n, null, { freeText: { name, instruction }, dose: null, quantity: null });

const summaryOf = (lines: readonly ServerLine[]): Prescription['safety'] => ({
  compared: lines.filter((l) => l.safety.state !== 'unchecked').map((l) => l.id),
  unchecked: lines.flatMap((l) =>
    l.safety.cause === null ? [] : [{ lineId: l.id, cause: l.safety.cause }],
  ),
  agentsUnknown: [],
  allergyState: 'recorded',
  namesOnly: false,
});

export function prescription(
  lines: readonly ServerLine[] = [line(1, PARACETAMOL)],
  extra: Partial<Prescription> = {},
): Prescription {
  return {
    id: RX_ID,
    visitId: VISIT_ID,
    version: 2,
    lines: [...lines],
    advice: null,
    safety: summaryOf(lines),
    replaces: null,
    updatedAt: at('10:44'),
    allowed: ['edit_prescription', 'issue_prescription', 'discard_prescription', 'save_template'],
    ...extra,
  };
}

export const rxPage = (
  shown: Prescription = prescription(),
  extra: Partial<RxPage> = {},
): RxPage => ({
  prescription: shown,
  alerts: visit().alerts,
  patient: visit().patient,
  lastWeight: { value: '64.0', takenAt: at('10:22') },
  ...extra,
});

export const start = (extra: Partial<Start> = {}): Start => ({
  favourites: [
    { drug: PARACETAMOL, dose: dose() },
    { drug: IBUPROFEN, dose: null },
  ],
  recent: [AMOXICILLIN],
  listState: { state: 'live', version: '2026.1' },
  ...extra,
});

export const LAST: Schemas['LastPrescription'] = {
  documentId: AID(830),
  issuedAt: '2026-11-04T08:00:00.000Z',
  doctorName: SAMER.name,
  lines: [content(PARACETAMOL), content(IBUPROFEN)],
};

export const template = (
  n: number,
  name: string,
  lines: readonly LineContent[],
): Schemas['MyRxTemplate'] => ({
  id: AID(840 + n),
  name,
  lines: [...lines],
  useCount: 3,
  lastUsedAt: null,
  version: 1,
});
export const SORE_THROAT = template(1, 'التهاب بلعوم', [content(IBUPROFEN), content(AMOXICILLIN)]);

/** As the issue answers it, with what the patient sees of it (A-11b). */
export const issued = (
  extra: Partial<Schemas['IssuedDocument']> = {},
): Schemas['IssuedDocument'] => ({
  release: {
    state: 'waiting_account',
    how: 'by_itself',
    at: at('10:20'),
    byName: SAMER.name,
    openedAt: null,
    earlierOpenedAt: null,
    version: 1,
    allowed: ['hide'],
  },
  id: AID(850),
  kind: 'prescription',
  number: '2026-000123',
  state: 'issued',
  issuedAt: at('10:20'),
  doctor: { ...SAMER, active: true },
  cancelled: null,
  replaces: null,
  replacedBy: null,
  storedCopy: 'pending',
  printed: null,
  allowed: [],
  ...extra,
});

export const draftRow = (
  lineCount = 2,
  n = 0,
  allowed: Schemas['VisitPrescription']['allowed'] = ['edit_prescription'],
): Schemas['VisitPrescription'] => ({
  draft: { id: n === 0 ? RX_ID : AID(860 + n), lineCount, updatedAt: at('10:44') },
  document: null,
  drugs: [],
  allowed,
});

/** The visit whose doctor may write a prescription. */
export const rxVisit = (extra: Partial<Visit> = {}): Visit =>
  visit({ allowed: ['edit_note', 'copy_previous', 'sign', 'write_prescription'], ...extra });

export interface RxServer {
  api: FakeApi;
  /** The draft as the server holds it; a test may change it as another device would. */
  held: { rx: Prescription };
  /** The saves it was sent. */
  saves: () => SaveRequest[];
}

/** The routes of the screen, over a draft that is kept as it is saved. */
export function rxServer(
  shown: Prescription = prescription(),
  page: Partial<RxPage> = {},
): RxServer {
  const api = a07Api('doctor', rxVisit());
  const held = { rx: shown };
  const known = [...LIST];
  api.answers[RX_API] = (body) => {
    if (body === undefined) return json(200, rxPage(held.rx, page));
    const sent = body as SaveRequest;
    if (sent.expectVersion !== held.rx.version)
      return errorAnswer(409, 'stale', { prescription: held.rx });
    const lines = sent.lines.map((input, i): ServerLine => {
      const found = known.find((d) => d.id === input.drug?.id) ?? null;
      const before = held.rx.lines.find((l) => l.id === input.id);
      const quantity = input.quantity?.computed
        ? { value: input.dose === null ? null : quantityOf(input.dose), computed: true }
        : input.quantity;
      const said = content(found, { ...input, drug: found, quantity });
      return {
        ...said,
        id: input.id,
        safety: before?.drug?.id === found?.id && before ? before.safety : checked(said),
        duplicate: false,
        position: i + 1,
      };
    });
    held.rx = {
      ...held.rx,
      lines,
      advice: sent.advice,
      version: held.rx.version + 1,
      updatedAt: at('10:46'),
      safety: { ...summaryOf(lines), allergyState: held.rx.safety.allergyState },
    };
    return json(200, held.rx);
  };
  api.answers[START_API] = () => json(200, start());
  api.answers[TEMPLATES_API] = () => json(200, { items: [SORE_THROAT], limit: 100 });
  api.answers[LAST_API] = () => json(200, LAST);
  api.answers[SEARCH_API] = (body) => {
    const words = (body as { query: string }).query.toLowerCase();
    return json(200, {
      items: known
        .filter((d) => `${d.nameLatin ?? ''} ${d.nameAr ?? ''}`.toLowerCase().includes(words))
        .map((d) => {
          const { state, cause } = checked({ drug: d });
          return { drug: d, favourite: d === PARACETAMOL, safety: { state, cause } };
        }),
      listState: { state: 'live', version: '2026.1' },
    });
  };
  const saves = () => (api.bodies[RX_API] ?? []) as SaveRequest[];
  return { api, held, saves };
}
