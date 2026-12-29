// A mouth on a server of its own (slice B-01-05): the events of @shifa/dental-chart, read and written
// as the API does (contract `Mouth` and `WriteTeethResult`; apps/api `teeth-commands.ts`), so that
// the screens and the device are tested against the rules and not against made-up answers. The
// contract test parses what it answers. Synthetic records only.
import type { Schemas } from '@shifa/api-client-ts';
import {
  allowedOn,
  type Command,
  decide,
  type Held,
  type Item,
  type Merge,
  type Mouth,
  mouthOf,
  questionsOf,
  type Refusal,
  type Said,
  type ToothEvent,
  type ToothValues,
  versionKey,
} from '@shifa/dental-chart';
import { must } from './a03-support.ts';
import { AID, ZONE } from './a04-support.ts';
import { buttonNamed, one } from './a05d-support.ts';
import { a07Api, VISIT_ID, type Visit, visit } from './a07-visit-support.ts';
import { click, flush } from './render.tsx';
import { type FakeApi, json } from './support.ts';

export type Sent = Schemas['ToothCommand'];
type Result = Schemas['WriteTeethResult'];
type Writer = Schemas['ToothWriter'];
type Stored = ToothEvent & { readonly writtenAt: string; readonly byName: string };
type Refused = { code: Schemas['ToothRefusalCode'] } & Partial<{
  reason: Schemas['ToothImpossible'];
  tooth: number;
  teeth: readonly number[];
  recordIds: readonly string[];
}>;

export const DENTIST = 'د. سمر العلي';
export const HELPER = 'هبة تجربة';
export const TODAY = '2026-12-03';
export const EARLIER = '2024-06-19';
/** A signed visit of the past. */
export const OLD_VISIT = AID(640);
export const TEETH_API = `/api/clinical/visits/${VISIT_ID}/teeth`;
export const MOUTH_API = `/api/clinical/patients/${visit().patient.id}/teeth`;
export const FAVOURITES_API = '/api/me/dental-favourites';

let made = 0;
export const nextId = () => {
  made += 1;
  return `6d2e8a10-7d1b-4e7a-9a40-${String(made).padStart(12, '0')}`;
};

const saidOf = ({
  status,
  surfaces,
  detail,
  detailText,
  reason,
  reasonText,
  referred,
  doneOn,
}: Partial<Sent>): Partial<Said> =>
  Object.fromEntries(
    Object.entries({
      status,
      surfaces,
      detail,
      detailText,
      reason,
      reasonText,
      referred,
      doneOn,
    }).filter(([, value]) => value !== undefined),
  );

function commandOf(c: Sent): Command {
  const common = {
    commandId: c.commandId,
    baseVersions: new Map(c.baseVersions.map((v) => [v.tooth, v.version] as const)),
    after: c.after ?? [],
    ends: c.ends ?? [],
  };
  const recordId = c.recordId ?? '';
  const tooth = c.tooth ?? 0;
  switch (c.kind) {
    case 'add':
      return {
        ...common,
        kind: 'add',
        item: must(c.item, 'item'),
        said: saidOf(c),
        parts: must(c.parts, 'parts').map((p) => ({
          ...{ tooth: null, beside: false, area: null, role: null },
          ...p,
        })),
        groupId: c.groupId ?? null,
      };
    case 'change':
      return { ...common, kind: 'change', recordId, said: saidOf(c) };
    case 'mark_done':
      return { ...common, kind: 'mark_done', recordId, doneOn: c.doneOn ?? null };
    case 'mark_wrong':
      return { ...common, kind: 'mark_wrong', recordId, reason: must(c.wrongReason, 'why') };
    case 'remove':
    case 'set_aside':
    case 'undo':
      return { ...common, kind: c.kind, recordId };
    case 'settle':
      return { ...common, kind: 'settle', recordId, tooth: c.tooth ?? null, keep: c.keep ?? [] };
    case 'dentition':
      return {
        ...common,
        kind: 'dentition',
        recordId,
        teeth: { dentition: must(c.dentition, 'dentition'), milkTeeth: c.milkTeeth ?? [] },
      };
    case 'note':
      return { ...common, kind: 'note', recordId, tooth, text: must(c.text, 'text') };
    case 'diagnosis':
      return {
        ...common,
        kind: 'diagnosis',
        recordId,
        tooth,
        diagnosis: {
          kind: c.diagnosisKind ?? 'caries',
          text: c.text ?? `من القائمة: ${c.diagnosisCode ?? ''}`,
          code: c.diagnosisCode ?? null,
          listVersion: c.listVersion ?? null,
        },
      };
  }
}

const PASSING = ['earlier_missing', 'visit_signed', 'command_id_taken'];
const values = (v: ToothValues) => ({ ...v, surfaces: [...v.surfaces] });

export class FakeMouth {
  events: Stored[] = [];
  merges: Merge[] = [];
  age: number;
  isDraft = true;
  /** The visit's own. */
  version = 3;
  writing: Writer | null = 'dentist';
  list: Schemas['DentalDiagnosisList'] | null = null;
  readonly answers = new Map<string, { teeth: number[]; refused: Refused | null }>();
  readonly #cancelled: string[] = [];
  #clock = Date.parse('2026-12-03T07:40:00.000Z');

  constructor(age = 34) {
    this.age = age;
  }

  get mouth(): Mouth<Stored> {
    return mouthOf(this.events, this.age, this.merges);
  }

  /** Written before, in the signed visit of `EARLIER`, or by another in this one (`visitId`). */
  put(
    sent: Partial<Sent> & Pick<Sent, 'kind'>,
    {
      visitId = OLD_VISIT,
      by = DENTIST,
      day = visitId === OLD_VISIT ? EARLIER : TODAY,
    }: { visitId?: string; by?: string; day?: string } = {},
  ): this {
    const versions = [...this.mouth.versions].map(([tooth, version]) => ({ tooth, version }));
    const all = [...new Set([...(sent.parts ?? []).map((p) => p.tooth ?? 0), sent.tooth ?? 0])];
    const command = commandOf({
      commandId: nextId(),
      deviceTime: this.#now(),
      baseVersions: [
        ...versions,
        ...all
          .filter((n) => !versions.some((v) => v.tooth === n))
          .map((tooth) => ({ tooth, version: 0 })),
      ],
      ...sent,
    } as Sent);
    const decided = this.#decide(command, visitId, day, 'dentist');
    if ('refused' in decided) throw new Error(`put: ${JSON.stringify(decided.refused)}`);
    this.#write(decided.events, by);
    return this;
  }

  /** `item` on teeth. */
  add(
    item: Item,
    teeth: number | readonly number[],
    said: Partial<Sent> = {},
    where: { visitId?: string; by?: string; day?: string } = {},
  ): this {
    const parts = [teeth].flat().map((tooth) => ({ recordId: nextId(), tooth }));
    return this.put(
      { kind: 'add', item, parts, ...said } as Partial<Sent> & { kind: 'add' },
      where,
    );
  }

  readonly idOf = (item: Item, tooth: number): string =>
    must(
      this.mouth.records.find(
        (r) => r.values.item === item && r.tooth === tooth && r.ended === null,
      ),
      `${item} on ${String(tooth)}`,
    ).id;

  /** What stands: `46 caries O`. */
  standing(): string[] {
    return this.mouth.records
      .filter((r) => r.ended === null)
      .map(({ tooth, area, values: v }) =>
        [
          tooth ?? area,
          v.item,
          ...(v.status === 'existing' || v.status === 'finding' ? [] : [v.status]),
          ...(v.surfaces.length > 0 ? [v.surfaces.join('')] : []),
        ].join(' '),
      );
  }

  read(visitId: string | null = VISIT_ID): Schemas['Mouth'] {
    const writing =
      this.writing !== null && visitId !== null && this.isDraft
        ? { visitId, day: TODAY, by: this.writing }
        : null;
    return {
      patientId: visit().patient.id,
      ageYears: this.age,
      ...this.#part(() => true, null, writing),
      today: TODAY,
      timeZone: ZONE,
      writing,
      diagnosisList: writing?.by === 'dentist' ? this.list : null,
    };
  }

  write({ commands }: Schemas['WriteTeethRequest'], by = DENTIST, as: Writer = 'dentist'): Result {
    const was = this.version;
    const count = this.events.length;
    const touched = new Set<number>();
    const named = new Set<string>();
    const result = commands.map((c) => {
      const answer = this.answers.get(c.commandId) ?? this.#one(c, by, as);
      for (const n of answer.teeth) touched.add(n);
      for (const n of answer.refused?.teeth ?? []) touched.add(n);
      for (const id of answer.refused?.recordIds ?? []) named.add(id);
      return { commandId: c.commandId, ...answer };
    });
    const wrote = this.events.length > count;
    if (wrote) this.version += 1;
    return {
      applied: result.flatMap(({ commandId, teeth, refused }) =>
        refused ? [] : [{ commandId, teeth }],
      ) as Result['applied'],
      refused: result.flatMap(({ commandId, refused }) =>
        refused
          ? [
              {
                commandId,
                code: refused.code,
                reason: refused.reason ?? null,
                tooth: refused.tooth ?? null,
                teeth: [...(refused.teeth ?? [])],
                recordIds: [...(refused.recordIds ?? [])],
              },
            ]
          : [],
      ) as Result['refused'],
      mouth: this.#part((r) => touched.has(versionKey(r)) || named.has(r.id), touched, {
        visitId: VISIT_ID,
        day: TODAY,
        by: as,
      }),
      visit: {
        version: this.version,
        updatedAt: this.#now(),
        writtenOn: wrote ? was : null,
      },
    };
  }

  #one(c: Sent, by: string, as: Writer): { teeth: number[]; refused: Refused | null } {
    const no = (refused: Refused) => {
      const answer = { teeth: [], refused };
      if (!PASSING.includes(refused.code)) this.answers.set(c.commandId, answer);
      return answer;
    };
    if (!this.isDraft) return no({ code: 'visit_signed' });
    const before = (c.after ?? []).map((id) => this.answers.get(id));
    if (before.includes(undefined)) return no({ code: 'earlier_missing' });
    if (before.some((a) => a?.refused)) return no({ code: 'earlier_refused' });
    const decided = this.#decide(commandOf(c), VISIT_ID, TODAY, as);
    if ('refused' in decided) return no(decided.refused);
    this.#write(decided.events, by);
    const answer = { teeth: [...decided.teeth], refused: null };
    this.answers.set(c.commandId, answer);
    return answer;
  }

  #decide(command: Command, id: string, day: string, by: Writer) {
    const context = { visit: { id, day }, today: TODAY, by, newId: nextId };
    return decide(this.mouth, command, context) as
      | { refused: Refusal }
      | { events: readonly ToothEvent[]; teeth: readonly number[] };
  }

  #write(events: readonly ToothEvent[], byName: string): void {
    const writtenAt = this.#now();
    this.events.push(...events.map((e): Stored => ({ ...e, writtenAt, byName })));
  }

  #now(): string {
    this.#clock += 60_000;
    return new Date(this.#clock).toISOString();
  }

  #part(
    shown: (r: Held) => boolean,
    teeth: ReadonlySet<number> | null,
    writing: Schemas['MouthWriting'] | null,
  ): Schemas['MouthPart'] {
    const { mouth } = this;
    const order = new Map(this.events.map((e, i) => [e.id, i]));
    const base = (r: Held) => {
      const events = r.events as readonly Stored[];
      const first = must(events[0], 'an event');
      const ending = events.find((e) => e.id === r.ended?.eventId);
      return {
        id: r.id,
        version: r.version,
        since: r.since,
        recordedAt: first.writtenAt,
        recordedByName: first.byName,
        visitId: r.visitId,
        visitState: r.visitId === VISIT_ID && this.isDraft ? 'draft' : 'signed',
        visitCancelled: this.#cancelled.includes(r.visitId),
        ended: r.ended && {
          how: r.ended.how,
          on: r.ended.on,
          byName: ending?.byName ?? null,
          reason: r.ended.reason,
          byRecordId: r.ended.byRecordId,
        },
        allowed: writing ? allowedOn(r, writing) : [],
        events: events.map((e) => ({
          id: e.id,
          order: order.get(e.id) ?? 0,
          commandId: e.commandId,
          command: e.command,
          visitId: e.visitId,
          version: e.version,
          kind: e.kind,
          day: e.day,
          at: e.writtenAt,
          byName: e.byName,
          end: e.kind === 'ended' ? e.end : null,
          undoes: e.kind === 'undone' ? e.undoes : null,
          ...(e.subject === 'settled'
            ? {}
            : { values: 'values' in e ? (e.values as unknown) : null }),
        })),
      };
    };
    const place = ({ tooth, beside, area }: Held) => ({ tooth, beside, area });
    const versions = teeth
      ? [...teeth].map((tooth) => ({ tooth, version: mouth.versions.get(tooth) ?? 0 }))
      : [...mouth.versions].map(([tooth, version]) => ({ tooth, version }));
    return {
      dentition: mouth.teeth.dentition,
      milkTeeth: [...mouth.teeth.milkTeeth],
      dentitionBy: mouth.teethBy,
      records: mouth.records
        .filter(shown)
        .map((r) => ({ ...base(r), ...values(r.values), ...place(r) })),
      notes: mouth.notes.filter(shown).map((r) => ({ ...base(r), ...r.values, tooth: r.tooth })),
      diagnoses: mouth.diagnoses
        .filter(shown)
        .map((r) => ({ ...base(r), ...r.values, tooth: r.tooth })),
      dentitions: mouth.dentitions.filter(shown).map((r) => ({ ...base(r), ...r.values })),
      settlements: mouth.settlements.filter(shown).map((r) => ({ ...base(r), tooth: r.tooth })),
      merges: mouth.merges.map(({ kept, other, last }) => ({
        kept: [...kept],
        other: [...other],
        lastEventId: last,
      })),
      settle: questionsOf(mouth)
        .filter((q) => !q.same)
        .map(({ tooth, charts }) => ({ tooth, charts })),
      versions,
    } as Schemas['MouthPart'];
  }
}

/** The mouth of the drawing «زيارة مفتوحة، للمريض سجلات سابقة», shorter. */
export const recorded = (): FakeMouth =>
  new FakeMouth()
    .add('filling', 16, { surfaces: ['O', 'M', 'D'], detail: 'composite' })
    .add('missing', 18)
    .add('caries', 46, { surfaces: ['O'] })
    .add('root_canal', 46, { status: 'planned' })
    .add('crown', 46, { status: 'planned' })
    .put({ kind: 'note', recordId: nextId(), tooth: 46, text: 'حساس للبارد' });

/** A visit of a dentist, with its mouth. */
export function withTeeth(api: FakeApi, server: FakeMouth, writes = true): FakeApi {
  api.answers[MOUTH_API] = (_, url) =>
    json(200, server.read(writes ? url.searchParams.get('visitId') : null));
  api.answers[TEETH_API] = (body) => json(200, server.write(body as Schemas['WriteTeethRequest']));
  api.answers[FAVOURITES_API] = (body) =>
    json(
      200,
      body ?? {
        adult: [
          'caries',
          'filling',
          'root_canal',
          'crown',
          'bridge',
          'implant',
          'extracted',
          'missing',
        ],
        child: ['caries', 'filling', 'pulpotomy', 'steel_crown', 'extracted', 'missing'],
      },
    );
  return api;
}
export const sentTeeth = (api: FakeApi): Sent[] =>
  (api.bodies[TEETH_API] ?? []).flatMap((b) => (b as Schemas['WriteTeethRequest']).commands);

/** The visit of a dentist: an empty note, and the mouth of `server`. */
export function teethApi(server: FakeMouth, extra: Partial<Visit> = {}): FakeApi {
  const shown = visit({ teeth: 'record', alerts: [], ...extra });
  return withTeeth(a07Api('doctor', shown), server);
}
export const teethPage = () => one('[data-testid="teeth"]');
export const line = () => one('[data-testid="teeth-line"]').textContent;
export const mark = () => one('[data-testid="teeth-state"]').textContent;
export const toothButton = (n: number) => one(`[data-tooth="${String(n)}"]`);
export async function pressTooth(n: number): Promise<void> {
  await click(toothButton(n));
}
export async function pick(...names: string[]): Promise<void> {
  for (const name of names)
    await click(
      must(
        [...one('[data-slot="tooth-card"]').querySelectorAll('button')].find((b) =>
          b.getAttribute('aria-label')?.startsWith(name),
        ),
        `surface ${name}`,
      ),
    );
}
const tile = (name: string) =>
  [
    ...one('[data-slot="item-picker"]').querySelectorAll<HTMLElement>('[role="tabpanel"] button'),
  ].find((b) => [...b.querySelectorAll('span')].some((s) => s.textContent === name));
export const offers = (name: string) => tile(name) !== undefined;
export async function take(name: string): Promise<void> {
  await click(must(tile(name), `item ${name}`));
  await flush(30);
}
export async function pressIn(root: ParentNode, name: string): Promise<void> {
  await click(buttonNamed(root, name));
  await flush(30);
}
export async function choice(name: string): Promise<void> {
  const found = [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find(
    (r) => r.textContent === name || r.getAttribute('aria-label') === name,
  );
  await click(must(found, `choice ${name}`));
}
/** What waits is told by the fixture's own clock: the record of `name` in the lists of the panel. */
export const recordRow = (name: string): HTMLElement =>
  must(
    [...document.querySelectorAll<HTMLElement>('[data-testid="tooth-record"]')].find(
      (r) => r.querySelector('b')?.textContent === name,
    ),
    `record ${name}`,
  );
