// What is recorded on the teeth of a visit, on its way to the server (slice B-01-05; spec B-01a
// criteria 4, 12, 13, 18–20; the B-01 contract's «Waiting to send» and «Conflict» rows), apart from
// React.
// * Each press is a command: decided at once by the rules the server has (@shifa/dental-chart),
//   shown on the mouth, and sent in its order. One without an answer is sent again as it was.
// * A tooth another person wrote on since is refused: the two wait for a choice (`clash.ts`), and
//   until then nothing more is recorded on that tooth. The others go on.
// * What work is charged as is asked where the server cannot tell (B-02-08): the command waits for the
//   answer and goes again under its own id; «إلغاء» takes it back. One made where no question can be
//   shown is never asked about: the server records it, and what is not clear waits for review.
// * A visit signed meanwhile, or a right that was taken away, takes nothing more: what was not sent
//   stays, to be read.
import type { Schemas } from '@shifa/api-client-ts';
import type { Decision, Mouth, Refusal } from '@shifa/dental-chart';
import {
  type Choices,
  type Keep,
  type KeptClash,
  stepsOf,
  theirsOf,
  withClash,
  writersOf,
} from './clash.ts';
import {
  type Draft,
  decideHere,
  isWork,
  namedTeeth,
  type Queued,
  queued,
  recordOf,
  sharesTooth,
  stepsIn,
  type ToothCharge,
  type Writer,
  wireOf,
} from './command.ts';
import { type Fact, isBehind, joined, type MouthRead, type ServerMouth } from './server-mouth.ts';
import type {
  AskedCharge,
  Charged,
  Checked,
  KeptRefusal,
  KeptTeeth,
  TeethAnswer,
  TeethEnd,
  TeethState,
  TeethView,
  Undone,
  Written,
} from './teeth-view.ts';

type Body = Schemas['WriteTeethRequest'];
type Result = Schemas['WriteTeethResult'];
type RefusedCommand = Schemas['RefusedToothCommand'];

export interface TeethSaverOptions {
  visitId: string;
  /** Who writes here, by the name that is shown; asked for when it may not have come yet. */
  me: string | (() => string);
  send: (body: Body) => Promise<TeethAnswer>;
  /** The visit after an answer that wrote on it. */
  onVisit?: (visit: Result['visit']) => void;
  /** A question about a charge can be shown now; without it none is ever asked. */
  asks?: () => boolean;
  /** Something was put on the visit's account, or taken off it. */
  onCharged?: () => void;
}

export const TEETH_TIMES = { retryMs: 2000, retryMaxMs: 60_000 } as const;
/** The contract's `TEETH_RULES.commandsMax`. */
const BATCH = 50;
const NO_FACTS = new Map<string, never>();
type Made = Exclude<Decision, { readonly refused: Refusal }>;
/** Kept in the chart as the reason of what another visit recorded and was not chosen. */
export const NOT_CHOSEN = 'لم يُختر عند التعارض';

export class TeethSaver {
  readonly #options: TeethSaverOptions;
  readonly #listeners = new Set<() => void>();
  #server: ServerMouth | null = null;
  #read: MouthRead | null = null;
  /** What answers held before the mouth was read. */
  #early: readonly Result['mouth'][] = [];
  #queue: readonly Queued[] = [];
  #clashes: readonly KeptClash[] = [];
  #refused: readonly KeptRefusal[] = [];
  /** What this page did, the last one last. */
  #steps: readonly Queued[] = [];
  /** Sent once at least: they go again as they are. */
  readonly #sent = new Set<string>();
  #asked: ReadonlyMap<string, AskedCharge> = NO_FACTS;
  #charged: ReadonlyMap<string, Charged> = NO_FACTS;
  #mouth: Mouth | null = null;
  /** Of the events that wait. */
  #facts: ReadonlyMap<string, Fact> = NO_FACTS;
  #closed: string | null = null;
  #running: Promise<TeethEnd> | null = null;
  #waiting = false;
  #batch: number = BATCH;
  #open = false;
  /** Its page is gone, and with it the certainty of whose session a request would go under. */
  #left = false;
  #behind = false;
  #savedAt: string | null = null;
  #retry: number = TEETH_TIMES.retryMs;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #view: TeethView;

  constructor(options: TeethSaverOptions) {
    this.#options = options;
    this.#view = this.#draw();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };
  view = (): TeethView => this.#view;

  /** An answer showed more on its teeth than is held here: the mouth is to be read again. */
  get behind(): boolean {
    return this.#behind;
  }
  get unsaved(): boolean {
    return this.#queue.length + this.#clashes.length + this.#refused.length > 0;
  }

  /** Runs while the visit is open; after it nothing more is sent from here: the device has it. */
  open(): () => void {
    this.#open = true;
    this.#left = false;
    return () => {
      this.#open = false;
      this.#left = true;
      this.#stopTimer();
    };
  }

  /** What was read. What waits stays over it, and what was written since is not hidden. */
  adopt(read: MouthRead): void {
    this.#server = joined(this.#server, read, read.ageYears);
    this.#read = read;
    this.#behind = false;
    // The read may have been made before they were written.
    for (const part of this.#early) this.#join(part);
    this.#early = [];
    this.#replay();
  }

  /** What is to be kept on the device now; null when the server has everything. */
  kept(): KeptTeeth | null {
    if (!this.unsaved) return null;
    return { queue: this.#queue, clashes: this.#clashes, refused: this.#refused };
  }

  /** Takes back what the device held, before what was recorded here meanwhile. */
  restore({ queue, clashes, refused }: KeptTeeth): void {
    const known = new Set(this.#queue.map((q) => q.commandId));
    // Nobody sees any more what it was done on: it is not asked about now.
    const before = queue
      .filter((q) => !known.has(q.commandId))
      .map((q): Queued => (isWork(q.draft) ? { ...q, quiet: true } : q));
    const since = this.#queue.map((q) => {
      if (this.#sent.has(q.commandId)) return q;
      const ids = before.filter((b) => sharesTooth(b, q.teeth)).map((b) => b.commandId);
      return { ...q, after: [...ids, ...q.after] };
    });
    this.#queue = [...before, ...since];
    this.#steps = [...stepsIn(before), ...this.#steps];
    for (const clash of clashes) this.#clashes = withClash(this.#clashes, clash);
    const told = new Set(this.#refused.map((r) => r.commandId));
    this.#refused = [...refused.filter((r) => !told.has(r.commandId)), ...this.#refused];
    this.#replay();
  }

  /** What `draft` would do, without doing it. */
  check(draft: Draft): Checked {
    const writer = this.#writer();
    if (!this.#mouth || !writer) return { refused: { code: 'forbidden' } };
    const named = namedTeeth(draft, this.#mouth);
    const held = this.#heldOf(named);
    if (held.length > 0) return { held };
    const decided = decideHere(this.#mouth, draft, crypto.randomUUID(), writer);
    if (!('refused' in decided)) return { ends: draft.ends };
    const { refused } = decided;
    return refused.code === 'would_end' ? { ends: refused.recordIds } : { refused };
  }

  /** One thing done on the teeth: shown and sent, or refused with why. */
  write(draft: Draft): Written {
    const writer = this.#writer();
    if (!this.#mouth || !writer) return { refused: { code: 'forbidden' } };
    const commandId = crypto.randomUUID();
    const named = namedTeeth(draft, this.#mouth);
    const held = this.#heldOf(named);
    if (held.length > 0) return { held };
    const decided = decideHere(this.#mouth, draft, commandId, writer);
    if ('refused' in decided) return decided;
    const teeth = [...new Set([...named, ...decided.teeth])];
    const reached = this.#heldOf(teeth);
    if (reached.length > 0) return { held: reached };
    const done = this.#put({ commandId, draft, teeth });
    this.#shown(decided, done);
    this.#steps = [...this.#steps, done];
    this.#publish();
    void this.flush();
    const ended = decided.events.flatMap((e) => (e.kind === 'ended' ? [e.recordId] : []));
    return { done, ended: [...new Set(ended)] };
  }

  /** «تراجع»: takes back the last thing done here; null where there is nothing. */
  undo(): Undone {
    const last = this.#steps.at(-1);
    const writer = this.#writer();
    if (!last || !this.#mouth || !writer) return null;
    const mouth = this.#mouth;
    const held = this.#heldOf(last.teeth);
    const commandId = crypto.randomUUID();
    const draft: Draft = { kind: 'undo', recordId: recordOf(last.draft), ends: [] };
    const decided = decideHere(mouth, draft, commandId, writer);
    if ('refused' in decided) return decided;
    // Another wrote on the record after it: theirs is not taken back from here.
    const by = new Map(mouth.events.map((e) => [e.id, e.commandId]));
    const isOwn = decided.events.every(
      (e) => e.kind !== 'undone' || by.get(e.undoes) === last.commandId,
    );
    if (!isOwn || held.length > 0) {
      return { refused: { code: 'impossible', reason: 'changed_elsewhere' } };
    }
    this.#steps = this.#steps.slice(0, -1);
    const teeth = [...new Set([...last.teeth, ...decided.teeth])];
    this.#shown(decided, this.#put({ commandId, draft, teeth }));
    this.#publish();
    void this.flush();
    return { undone: last };
  }

  /** What the work is charged as; null: it is not recorded after all. */
  answer(commandId: string, charges: readonly ToothCharge[] | null): void {
    if (!this.#asked.has(commandId)) return;
    this.#asked = new Map([...this.#asked].filter(([id]) => id !== commandId));
    if (charges === null) {
      this.#steps = this.#steps.filter((q) => q.commandId !== commandId);
      this.#queue = this.#queue
        .filter((q) => q.commandId !== commandId)
        .map((q) => ({ ...q, after: q.after.filter((id) => id !== commandId) }));
    } else {
      this.#queue = this.#queue.map((q) => (q.commandId === commandId ? { ...q, charges } : q));
    }
    this.#replay();
    void this.flush();
  }

  choices(clash: KeptClash): Choices {
    const can = (keep: Keep) => this.#stepsOf(clash, keep) !== null;
    return { both: can('both'), mine: can('mine'), theirs: can('theirs') ? 'kept' : 'dropped' };
  }
  /** What ends if both are kept. */
  endsWithBoth(clash: KeptClash): readonly string[] {
    return this.#stepsOf(clash, 'both')?.ended ?? [];
  }

  choose(clash: KeptClash, keep: Keep): void {
    // Before the mouth is read, or by who writes no more, a choice would drop one side unseen.
    if (!this.#mouth || !this.#server || !this.#writer()) return;
    const found = this.#clashes.find((c) => c.mine[0]?.commandId === clash.mine[0]?.commandId);
    if (!found) return;
    const steps = this.#stepsOf(found, keep)?.steps ?? [];
    if (steps.length === 0 && keep !== 'theirs') return;
    this.#clashes = this.#clashes.filter((c) => c !== found);
    for (const { isMine, ...step } of steps) {
      const done = this.#put(step, step.deviceTime, !isMine);
      if (isMine) this.#steps = [...this.#steps, done];
    }
    this.#replay();
    void this.flush();
  }

  /** The refusals were read. */
  acknowledge(): void {
    this.#refused = [];
    this.#publish();
  }

  /** What this visit takes no more was read: nothing of it waits, and nothing more is taken here. */
  drop(): void {
    this.#closed ??= 'visit_signed';
    this.#queue = [];
    this.#clashes = [];
    this.#refused = [];
    this.#asked = NO_FACTS;
    this.#replay();
  }

  /** Sends all that waits, and says how it ended. */
  async flush(): Promise<TeethEnd> {
    this.#stopTimer();
    // One on its way may have begun without the connection that is back now: then it is tried again.
    let isEarlier = this.#running !== null;
    for (;;) {
      this.#running ??= this.#run().finally(() => {
        this.#running = null;
        this.#publish();
        if (this.#waiting && this.#open && this.#closed === null) this.#later();
      });
      const end = await this.#running;
      const again = end === 'failed' && isEarlier && this.#closed === null;
      isEarlier = false;
      if (again) continue;
      // Recorded at its very end: that goes now.
      if (end === 'failed' || this.#queue.length === 0) return end;
    }
  }

  /** Back online: what waits goes now. */
  wake(): void {
    if (this.#queue.length === 0 || this.#closed !== null) return;
    this.#retry = TEETH_TIMES.retryMs;
    void this.flush();
  }

  async #run(): Promise<TeethEnd> {
    for (;;) {
      if (this.#queue.length === 0) return this.#end();
      if (this.#closed !== null || this.#left) return 'failed';
      // What is asked about, and all that was done after it, wait for the answer.
      const at = this.#queue.findIndex((q) => this.#asked.has(q.commandId));
      const batch = this.#queue.slice(0, at === -1 ? this.#batch : Math.min(at, this.#batch));
      if (batch.length === 0) return 'failed';
      this.#waiting = false;
      for (const { commandId } of batch) this.#sent.add(commandId);
      const asks = this.#options.asks?.() ?? false;
      const answer = await this.#options.send({ commands: batch.map((q) => wireOf(q, asks)) });
      if (answer.kind === 'none') {
        this.#waiting = true;
        return 'failed';
      }
      this.#retry = TEETH_TIMES.retryMs;
      if (answer.kind === 'refused') {
        this.#closed = answer.code;
        this.#asked = NO_FACTS;
      } else if (answer.kind === 'unreadable') this.#findUnreadable(batch);
      else this.#take(batch, answer.result);
      this.#replay();
    }
  }
  #end(): TeethEnd {
    if (this.#clashes.length > 0) return 'conflict';
    return this.#refused.length > 0 ? 'refused' : 'saved';
  }

  /** One by one until the one it is about is found: that one is told, the others go on. */
  #findUnreadable(batch: readonly Queued[]): void {
    const [own] = batch;
    this.#batch = batch.length === 1 ? BATCH : 1;
    if (batch.length > 1 || !own) return;
    this.#queue = this.#queue.filter((q) => q !== own);
    this.#steps = this.#steps.filter((q) => q.commandId !== own.commandId);
    this.#refuse(own, { code: 'impossible', reason: null, tooth: null, teeth: [] });
  }

  #join(part: Result['mouth']): void {
    if (!this.#server) return;
    const { merges, age } = this.#server.mouth;
    this.#server = joined(this.#server, part, age);
    if (isBehind(this.#server, part, merges.length)) this.#behind = true;
  }

  #take(batch: readonly Queued[], { applied, refused, mouth, visit }: Result): void {
    if (this.#server) this.#join(mouth);
    else this.#early = [...this.#early, mouth];
    this.#savedAt = visit.updatedAt;
    const gone = new Set(applied.map((a) => a.commandId));
    const all = new Map(batch.map((q) => [q.commandId, q]));
    const missing = refused.filter((r) => r.code === 'earlier_missing');
    // One it was made after never came, and will not: nothing else moved.
    const isStuck = missing.length === batch.length;
    for (const no of refused) {
      const own = all.get(no.commandId);
      if (!own) continue;
      if (no.code === 'visit_signed') {
        this.#closed = no.code;
        continue;
      }
      if (no.code === 'earlier_missing' && !isStuck) continue;
      if (no.code === 'needs_charge') {
        const { commandId, draft, teeth, charges } = own;
        const treatments = no.treatments ?? [];
        const ask = { commandId, draft, teeth, treatments, again: charges !== undefined };
        this.#asked = new Map([...this.#asked, [commandId, ask]]);
        continue;
      }
      if (no.code === 'needs_consent_answer') {
        // Until its question is built (B-02-10) it goes as work of a device that cannot ask: recorded,
        // with the consent as it stands.
        this.#queue = this.#queue.map((q) => (q === own ? { ...q, quiet: true } : q));
        continue;
      }
      gone.add(no.commandId);
      this.#steps = this.#steps.filter((q) => q.commandId !== no.commandId);
      this.#refuse(own, no);
    }
    this.#queue = this.#queue.filter((q) => !gone.has(q.commandId));
    this.#options.onVisit?.(visit);
    const paid = applied.filter((a) => a.charges.length > 0);
    if (paid.length === 0) return;
    this.#charged = new Map([
      ...this.#charged,
      ...paid.flatMap(({ commandId, charges }) => {
        const draft = all.get(commandId)?.draft;
        if (draft === undefined) return [];
        return [[commandId, { kind: draft.kind, recordId: recordOf(draft), charges }] as const];
      }),
    ]);
    this.#options.onCharged?.();
  }

  #refuse(
    own: Queued,
    { code, reason, tooth, teeth }: Omit<RefusedCommand, 'commandId' | 'recordIds'>,
  ): void {
    if (code === 'stale_tooth') {
      this.#clashes = withClash(this.#clashes, { teeth, mine: [own] });
      return;
    }
    const before = this.#clashes.find((c) => c.mine.some((q) => own.after.includes(q.commandId)));
    if (code === 'earlier_refused' && before) {
      this.#clashes = withClash(this.#clashes, { teeth: before.teeth, mine: [own] });
      return;
    }
    const { commandId, draft } = own;
    const about = teeth.length > 0 ? teeth : own.teeth;
    this.#refused = [...this.#refused, { commandId, code, reason, tooth, teeth: about, draft }];
  }

  /** Those of the teeth on which a choice is waited for. */
  #heldOf(teeth: readonly number[]): number[] {
    return this.#clashes.flatMap((c) => c.teeth).filter((n) => teeth.includes(n));
  }

  #stepsOf(clash: KeptClash, keep: Keep) {
    const writer = this.#writer();
    if (!this.#mouth || !this.#server || !writer) return null;
    return stepsOf(clash, keep, { mouth: this.#mouth, server: this.#server, writer }, NOT_CHOSEN);
  }

  #put(
    step: Pick<Queued, 'commandId' | 'draft' | 'teeth'>,
    deviceTime?: string,
    ofChoice = false,
  ): Queued {
    const server = this.#server?.mouth ?? { versions: new Map<number, number>() };
    const made = queued(step, server, this.#queue, deviceTime, ofChoice);
    const isQuiet = isWork(made.draft) && this.#options.asks?.() !== true;
    const own: Queued = isQuiet ? { ...made, quiet: true } : made;
    this.#queue = [...this.#queue, own];
    return own;
  }

  #writer(): Writer | null {
    const writing = this.#read?.writing;
    if (!this.#read || !writing || this.#closed !== null) return null;
    return { visitId: writing.visitId, day: writing.day, by: writing.by, today: this.#read.today };
  }

  /** What waits, over what the server has. One that no longer fits is not shown: its answer tells. */
  #replay(): void {
    const writer = this.#writer();
    this.#mouth = this.#server?.mouth ?? null;
    this.#facts = NO_FACTS;
    if (writer) {
      for (const waiting of this.#queue) {
        if (!this.#mouth) break;
        const decided = decideHere(this.#mouth, waiting.draft, waiting.commandId, writer);
        if (!('refused' in decided)) this.#shown(decided, waiting);
      }
    }
    this.#publish();
  }
  #shown({ mouth, events }: Made, { deviceTime }: Queued): void {
    this.#mouth = mouth;
    const { me } = this.#options;
    const fact = { byName: typeof me === 'string' ? me : me(), at: deviceTime };
    this.#facts = new Map([...this.#facts, ...events.map((e) => [e.id, fact] as const)]);
  }

  #later(): void {
    this.#stopTimer();
    const wait = this.#retry;
    this.#retry = Math.min(wait * 2, TEETH_TIMES.retryMaxMs);
    this.#timer = setTimeout(() => {
      this.#timer = null;
      void this.flush();
    }, wait);
  }
  #stopTimer(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
  }

  #state(): TeethState {
    const count = this.#queue.length;
    if (this.#closed !== null) return { kind: 'closed', code: this.#closed, count };
    if (this.#clashes.length > 0) return { kind: 'conflict', count: this.#clashes.length };
    if (count > 0) return { kind: this.#waiting ? 'waiting' : 'sending', count };
    if (this.#refused.length > 0) return { kind: 'refused', count: this.#refused.length };
    return { kind: 'saved', at: this.#savedAt };
  }
  #draw(): TeethView {
    const server = this.#server;
    return {
      mouth: this.#mouth,
      read: this.#read,
      facts: this.#factsNow(),
      visits: server?.visits ?? NO_FACTS,
      state: this.#state(),
      clashes: this.#clashes.map((c) => ({
        ...c,
        by: server ? writersOf(c, server) : [],
        theirs: server ? theirsOf(c, server) : [],
      })),
      refusals: this.#refused,
      canUndo: this.#steps.length > 0 && this.#writer() !== null,
      asks: this.#closed === null ? [...this.#asked.values()] : [],
      charged: this.#charged,
      works: new Set(this.#queue.flatMap((q) => (isWork(q.draft) ? [q.commandId] : []))),
    };
  }
  #factsNow(): ReadonlyMap<string, Fact> {
    const read = this.#server?.facts ?? NO_FACTS;
    return this.#facts.size === 0 ? read : new Map([...read, ...this.#facts]);
  }
  #publish(): void {
    this.#view = this.#draw();
    for (const listener of this.#listeners) listener();
  }
}
