// The consents of a patient on a server of its own (slice B-02-10): reads and writes as the API does
// (contracts of `dental-consents.ts`, `dental-consent-page.ts`, `dental-consent-texts.ts`), the lock of the
// session with it: while the device is with the patient every other route answers 423. Synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import {
  CancelConsentRequest,
  ConsentOnPaperRequest,
  ConsentWriteRequest,
  RefuseConsentRequest,
  ReturnDeviceRequest,
  type SessionView,
  SignConsentRequest,
  StartConsentRequest,
  WithdrawConsentRequest,
} from '@shifa/contracts';
import { KINDS } from '../src/clinical/consents/text.ts';
import { isInked } from '../src/clinical/plans/ink.ts';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import { visit } from './a07-visit-support.ts';
import { HEAD, IMAGES, paper } from './a08-documents-support.ts';
import { DENTIST, nextId } from './b01-teeth-support.ts';
import { errorAnswer, type FakeApi, json } from './support.ts';

export type Consent = Schemas['Consent'];
export type Need = Schemas['ConsentNeed'];
export type Kind = Schemas['ConsentKind'];
type Words = Schemas['ConsentWords'];
type KindTexts = Schemas['ConsentKindTexts'];

export const DAY = '2026-12-03';
export const PASSWORD = 'synthetic-pass-1';
export const PATIENT_NAME = visit().patient.displayName;
/** One part is the word of its place, for a text that says nothing of anybody. */
export const wordsOf = (kind: Kind, extra: Partial<Words> = {}): Words => ({
  ...{ source: 'clinic', version: '1', title: `عنوان ${kind}`, statement: `إقرار ${kind}` },
  parts: {
    ...{ what: `ما سنفعله ${kind}`, benefits: `الفائدة ${kind}`, risks: 'ألم\nتورم' },
    ...{ alternatives: `البدائل ${kind}`, without: `دون علاج ${kind}` },
  },
  ...extra,
});
export const need = (extra: Partial<Need> = {}): Need => ({
  ...{ planItemId: null, recordIds: [AID(980)], planName: null, name: 'قلع', teeth: [18] },
  ...{ area: null, kind: 'extraction', word: 'none', on: null, consentId: null },
  ...extra,
});
export const consent = (extra: Partial<Consent> = {}): Consent => ({
  ...{ id: nextId(), version: 1, patientId: visit().patient.id, kind: 'extraction' },
  ...{ state: 'draft', number: null, line: null, startedAt: `${DAY}T07:50:00.000Z` },
  items: [{ name: 'قلع', teeth: [18], area: null }],
  text: wordsOf('extraction'),
  ...{ signedBy: null, signedAt: null, signedOn: null, on: null, validUntil: null },
  ...{ dentistName: DENTIST, presentName: null, documentId: null, photoId: null, reason: null },
  allowed: ['hand_over', 'print', 'attach_paper', 'refuse', 'cancel'],
  ...extra,
});
export const signed = (extra: Partial<Consent> = {}): Consent =>
  consent({
    ...{ state: 'signed', number: '2026-000077', version: 3, documentId: HEAD.id },
    signedBy: { name: PATIENT_NAME, relation: null, whyNotPatient: null },
    ...{ signedAt: `${DAY}T08:00:00.000Z`, signedOn: DAY, on: DAY, validUntil: '2027-06-02' },
    ...{ presentName: DENTIST, allowed: ['withdraw', 'cancel'] },
    ...extra,
  });

interface Answer {
  status: number;
  body?: unknown;
}
const ok = (body: unknown): Answer => ({ status: 200, body });
class No extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
const invalid = (reason: string) =>
  new No(400, 'validation_failed', { details: [{ path: 'body', code: 'custom', reason }] });

export class FakeConsents {
  needs: Need[];
  consents: Consent[];
  /** Of the clinic's own, by kind. */
  texts: KindTexts[];
  mayStart = true;
  mayWriteTexts = true;
  denied = false;
  minor = false;
  /** The files cannot be read now. */
  filesAreOut = false;
  /** Too many passwords: until when. */
  shutUntil: string | null = null;
  /** Written, and its answer is lost: how many times. */
  loses = 0;
  /** How many readings of the list the server cannot answer. */
  fails = 0;
  /** Nothing reaches the server. */
  isCut = false;
  /** The consent in the hands of the patient, and what became of it. */
  held: { id: string; state: 'with_patient' | 'signed' | 'left' } | null = null;
  api: FakeApi | null = null;
  readonly sent: { path: string; body: unknown }[] = [];
  readonly #known = new Map<string, Answer>();
  #open: SessionView | null = null;
  #numbers = 80;

  constructor({
    needs = [need()],
    consents = [],
    kinds = ['extraction', 'general'],
  }: {
    needs?: Need[];
    consents?: Consent[];
    kinds?: readonly Kind[];
  } = {}) {
    this.needs = needs;
    this.consents = consents;
    this.texts = KINDS.map((kind) => {
      const { title, parts, statement } = wordsOf(kind);
      const own = {
        version: 1,
        title,
        parts,
        statement,
        at: `${DAY}T06:00:00.000Z`,
        byName: DENTIST,
      };
      const has = kinds.includes(kind);
      return {
        ...{ kind, revision: has ? 1 : 0, shifa: null },
        versions: has ? [{ ...own, signedCount: 0, current: true }] : [],
      };
    });
  }

  textOf = (kind: Kind): KindTexts =>
    must(
      this.texts.find((t) => t.kind === kind),
      kind,
    );
  #words(kind: Kind): Words | null {
    const { versions, shifa } = this.textOf(kind);
    const own = versions.find((v) => v.current);
    if (!own) return shifa;
    const { title, parts, statement, version } = own;
    return { source: 'clinic', version: String(version), title, parts, statement };
  }
  get kinds(): Kind[] {
    return KINDS.filter((k) => this.#words(k) !== null);
  }
  of = (id: string): Consent =>
    must(
      this.consents.find((c) => c.id === id),
      'a consent',
    );
  #put(id: string, to: Partial<Consent>): Consent {
    const was = this.of(id);
    const now = { ...was, version: was.version + 1, ...to };
    this.consents = this.consents.map((c) => (c.id === id ? now : c));
    return now;
  }
  #now(id: string, expectVersion: number, act: Consent['allowed'][number]): Consent {
    const own = this.of(id);
    if (own.version !== expectVersion || !own.allowed.includes(act)) throw new No(409, 'stale');
    return own;
  }
  #number(): string {
    this.#numbers += 1;
    return `2026-0000${String(this.#numbers)}`;
  }

  /** The device leaves the member's hands, and comes back to them. */
  lock(id: string): void {
    this.held = { id, state: 'with_patient' };
    const api = must(this.api, 'an api');
    this.#open = api.session;
    if (api.session)
      api.session = {
        ...api.session,
        ...{ withPatient: true, tenantId: null, branchId: null, roles: [], permissions: [] },
      };
  }
  unlock(): void {
    this.held = null;
    must(this.api, 'an api').session = this.#open;
  }

  #page(): Schemas['ConsentPage'] {
    const { id, state } = must(this.held, 'the device with a patient');
    const own = this.of(id);
    return {
      state,
      ...{ clinicName: 'عيادة تجربة للأسنان', logo: null, memberName: DENTIST },
      content:
        state === 'signed' || own.text === null
          ? null
          : {
              ...{ patientName: PATIENT_NAME, minor: this.minor, dentistName: DENTIST },
              ...{ text: own.text, items: own.items, line: own.line },
            },
      ...{ number: own.number, signedAt: own.signedAt },
    };
  }

  #start(body: unknown): Answer {
    const { planItemIds, recordIds, kind, line, ownPaper } = StartConsentRequest.parse(body);
    const chosen = this.needs.filter(
      (n) =>
        planItemIds.includes(n.planItemId ?? '') || n.recordIds.some((r) => recordIds.includes(r)),
    );
    const text = ownPaper ? null : this.#words(kind);
    if (text === null && !ownPaper) throw new No(409, 'no_text');
    const begun = consent({
      ...{ kind, line, text },
      items: chosen.map(({ name, teeth, area }) => ({ name, teeth, area })),
      allowed: [
        ...(ownPaper ? [] : (['hand_over', 'print'] as const)),
        ...(['attach_paper', 'refuse', 'cancel'] as const),
      ],
    });
    this.consents = [begun, ...this.consents];
    return ok(begun);
  }
  #end(id: string, act: string, body: unknown): Answer {
    if (act === 'hand-over') {
      const { expectVersion } = ConsentWriteRequest.parse(body);
      this.#now(id, expectVersion, 'hand_over');
      this.#put(id, { state: 'with_patient' });
      this.lock(id);
      return { status: 204 };
    }
    const none = { allowed: [] as Consent['allowed'], validUntil: null };
    if (act === 'paper') {
      const { expectVersion, attachmentId, signedOn } = ConsentOnPaperRequest.parse(body);
      this.#now(id, expectVersion, 'attach_paper');
      const kept = { state: 'on_paper', number: this.#number(), photoId: attachmentId } as const;
      const until = { signedOn, on: signedOn, documentId: HEAD.id };
      return ok(this.#put(id, { ...none, ...kept, ...until, allowed: ['withdraw', 'cancel'] }));
    }
    if (act === 'refuse') {
      const { expectVersion, on, reason, signature, signer } = RefuseConsentRequest.parse(body);
      this.#now(id, expectVersion, 'refuse');
      if (signer !== null && signer.relation === null && this.minor)
        throw invalid('guardian_needed');
      const paper = signature && { number: this.#number(), documentId: HEAD.id, signedBy: signer };
      return ok(this.#put(id, { ...none, state: 'refused', on, reason, ...paper }));
    }
    if (act === 'withdraw') {
      const { expectVersion, on, reason } = WithdrawConsentRequest.parse(body);
      this.#now(id, expectVersion, 'withdraw');
      return ok(this.#put(id, { ...none, state: 'withdrawn', on, reason }));
    }
    const { expectVersion, reason } = CancelConsentRequest.parse(body);
    this.#now(id, expectVersion, 'cancel');
    return ok(this.#put(id, { ...none, state: 'cancelled', on: DAY, reason }));
  }
  #sign(body: unknown): Answer {
    const { name, relation, whyNotPatient, signature } = SignConsentRequest.parse(body);
    const { id } = must(this.held, 'the device with a patient');
    if (this.filesAreOut) throw new No(503, 'storage_unavailable');
    if (this.minor && relation === null) throw invalid('guardian_needed');
    if (!isInked(signature.strokes)) throw invalid('empty_signature');
    if (this.of(id).state === 'signed') throw new No(409, 'already_signed');
    const now = this.#put(id, {
      ...{ state: 'signed', number: this.#number(), documentId: HEAD.id },
      signedBy: { name, relation, whyNotPatient },
      ...{ signedAt: `${DAY}T08:20:00.000Z`, signedOn: DAY, on: DAY, validUntil: '2027-06-02' },
      ...{ presentName: DENTIST, allowed: ['withdraw', 'cancel'] },
    });
    this.held = { id, state: 'signed' };
    this.needs = this.needs.map((n) =>
      now.items.some((i) => i.name === n.name && i.teeth.join() === n.teeth.join())
        ? { ...n, word: 'signed', on: DAY, consentId: id }
        : n,
    );
    return ok({ number: now.number, signedAt: now.signedAt });
  }
  #text(kind: Kind, act: string | undefined, body: unknown): Answer {
    const of = this.textOf(kind);
    const { expectVersion, title, parts, statement } = body as Schemas['SaveConsentTextRequest'];
    if (expectVersion !== of.revision) throw new No(409, 'stale');
    const before = of.versions.map((v) => ({ ...v, current: false }));
    const own = { version: before.length + 1, title, parts, statement, byName: DENTIST };
    const next = { ...own, at: `${DAY}T09:00:00.000Z`, signedCount: 0, current: true };
    const now = {
      ...of,
      revision: of.revision + 1,
      versions: act === undefined ? [next, ...before] : before,
    };
    this.texts = this.texts.map((t) => (t.kind === kind ? now : t));
    return ok(now);
  }

  /** Null: no route of the consents. */
  #route(method: string, path: string, body: unknown): (() => Answer) | null {
    if (path === '/consent-page') return () => ok(this.#page());
    if (path === '/consent-page/sign') return () => this.#sign(body);
    if (path === '/consent-page/leave')
      return () => {
        if (this.held) this.held = { ...this.held, state: 'left' };
        return { status: 204 };
      };
    if (path === '/consent-page/return')
      return () => {
        if (this.shutUntil !== null) throw new No(429, 'phone_locked', { until: this.shutUntil });
        if (ReturnDeviceRequest.parse(body).password !== PASSWORD)
          throw new No(401, 'wrong_password');
        const { id, state } = must(this.held, 'the device with a patient');
        if (state !== 'signed') this.#put(id, { state: 'draft' });
        this.unlock();
        return ok({ consentId: id, patientId: visit().patient.id });
      };
    if (path === '/clinical/consent-texts')
      return () => ok({ kinds: this.texts, mayWrite: this.mayWriteTexts });
    const text = /^\/clinical\/consent-texts\/([a-z_]+)(?:\/(archive))?$/.exec(path);
    if (text) return () => this.#text(text[1] as Kind, text[2], body);
    if (/^\/clinical\/patients\/[^/]+\/consents$/.test(path)) {
      if (method === 'POST') return () => this.#start(body);
      return () => {
        if (this.denied) throw new No(403, 'forbidden');
        const { needs, consents, kinds, mayStart, mayWriteTexts } = this;
        return ok({ needs, consents, kinds, mayStart, mayWriteTexts });
      };
    }
    const one = /^\/clinical\/consents\/([^/]+)(?:\/([a-z-]+))?$/.exec(path);
    if (!one) return null;
    const [, id = '', act] = one;
    if (act === undefined) return () => ok(this.of(id));
    if (act === 'print') return () => ok({ page: paper(), images: IMAGES });
    return () => this.#end(id, act, body);
  }

  async answer(request: Request): Promise<Response | null> {
    const path = new URL(request.url).pathname.replace(/^\/api/, '');
    if (this.isCut) throw new TypeError('offline');
    const isOpen =
      path.startsWith('/consent-page') || ['/auth/session', '/auth/sign-out'].includes(path);
    if (this.held !== null && !isOpen) return errorAnswer(423, 'with_patient');
    if (this.held === null && path.startsWith('/consent-page'))
      return errorAnswer(409, 'not_with_patient');
    if (this.fails > 0 && request.method === 'GET' && path.endsWith('/consents')) {
      this.fails -= 1;
      return errorAnswer(503, 'unavailable');
    }
    // The pieces of a file are no words of a consent.
    const isSaid = request.method !== 'GET' && !path.startsWith('/files/');
    const typed = isSaid ? await request.clone().text() : '';
    const body: unknown = typed === '' ? undefined : JSON.parse(typed);
    const route = this.#route(request.method, path, body);
    if (route === null) return null;
    if (body !== undefined) this.sent.push({ path, body });
    const commandId = (body as { commandId?: string } | undefined)?.commandId;
    const known = commandId === undefined ? undefined : this.#known.get(commandId);
    let answer: Answer;
    try {
      answer = known ?? route();
    } catch (err) {
      if (err instanceof No) return errorAnswer(err.status, err.code, err.extra);
      throw err;
    }
    if (commandId !== undefined) this.#known.set(commandId, answer);
    if (body !== undefined && this.loses > 0) {
      this.loses -= 1;
      throw new TypeError('the answer was lost');
    }
    return answer.body === undefined
      ? new Response(null, { status: answer.status })
      : json(answer.status, answer.body);
  }
  bodies = (end: string): Record<string, unknown>[] =>
    this.sent.filter((s) => s.path.endsWith(end)).map((s) => s.body as Record<string, unknown>);
}

/** The routes of the consents over `api`, and its lock. */
export function withConsents(api: FakeApi, server: FakeConsents): FakeApi {
  server.api = api;
  const { fetch } = api;
  api.fetch = async (request) => {
    const own = await server.answer(request);
    if (own === null) return fetch(request);
    api.calls.push(`${request.method} ${new URL(request.url).pathname}`);
    return own;
  };
  return api;
}
