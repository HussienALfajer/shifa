// What every write of a consent has in common (B-02-09): its command, the chart, its mouth and the
// consent held in that order, the right to the act, the state and the version the member saw, and the
// consent as it is after. A repeated command answers the consent as it is now.
import { type HttpException, Inject, Injectable, HttpException as Refused } from '@nestjs/common';
import type { Consent, ConsentAction, PlanSignature } from '@shifa/contracts';
import type { AuditEventName, Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  auditVisit,
  type ClinicalWho,
  consentsViewRow,
  heldCommand,
  keepCommand,
  writeView,
} from '../clinical/index.ts';
import { StoredFiles } from '../files/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { appointmentBranch, todayIn } from '../scheduling/index.ts';
import { consentToWrite, mayOn, takes } from './consent-access.ts';
import { type ConsentRow, type KeptConsent, keptConsent } from './consent-store.ts';
import { consentOne } from './consent-views.ts';
import { type PlanMember, planMember } from './plan-access.ts';
import { invalid } from './plan-checks.ts';
import { isSigned, signatureImage } from './signature-image.ts';

type AuditData = Record<string, string | number | boolean | null>;
type Command = NonNullable<Awaited<ReturnType<typeof heldCommand>>>;

/** A consent held for one act on it, by one who may. */
export interface ConsentWriting {
  readonly tx: Tx;
  readonly who: ClinicalWho;
  readonly member: PlanMember;
  /** The member's own membership. */
  readonly me: string;
  readonly at: Date;
  /** The branch's day. */
  readonly today: string;
  readonly requestId: string;
  readonly chart: ClinicalChart;
  readonly kept: KeptConsent;
}
export interface ConsentAsked {
  readonly who: ClinicalWho;
  readonly id: string;
  readonly requestId: string;
  readonly action: ConsentAction;
  readonly body: { readonly commandId: string; readonly expectVersion: number };
}
/** `act` writes the consent; `check` refuses what it would, before a signature is drawn. */
interface Act {
  readonly check?: (w: ConsentWriting) => void;
  readonly act: (w: ConsentWriting) => Promise<void>;
}
interface SignedAct extends Pick<Act, 'check'> {
  readonly act: (w: ConsentWriting, fileId: string) => Promise<void>;
}

@Injectable()
export class ConsentWrites {
  constructor(
    @Inject(TenantDb) readonly tenants: TenantDb,
    @Inject(CLOCK) readonly clock: Clock,
    @Inject(StoredFiles) readonly files: StoredFiles,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
  ) {}

  async today(tx: Tx, branchId: string): Promise<string> {
    const branch = await appointmentBranch(tx, branchId);
    if (!branch) throw new Error('a consent without its branch');
    return todayIn(branch.timeZone, this.clock);
  }

  change(asked: ConsentAsked, { act }: Pick<Act, 'act'>): Promise<Consent> {
    return this.tenants.run(asked.who.scope, async (tx) => {
      const { w, repeat } = await this.#held(tx, asked);
      if (!repeat) {
        await act(w);
        await this.#keep(w, asked);
      }
      return this.#answer(w, repeat);
    });
  }

  /** The same with what the patient drew, whose picture is stored first and belongs to the act. */
  async signed(
    asked: ConsentAsked,
    signature: PlanSignature,
    path: string,
    { check, act }: SignedAct,
  ): Promise<Consent> {
    const { tenants } = this;
    const { scope } = asked.who;
    const before = () =>
      tenants.run(scope, async (tx) => {
        const { w, repeat } = await this.#held(tx, asked);
        if (repeat) return this.#answer(w, true);
        check?.(w);
        return null;
      });
    const known = await before();
    if (known) return known;
    const now: { made: Consent | null } = { made: null };
    await this.withSignature(asked.who, signature, path, async (tx, fileId) => {
      const { w, repeat } = await this.#held(tx, asked);
      if (repeat) return false;
      check?.(w);
      await act(w, fileId);
      await this.#keep(w, asked);
      now.made = await this.#answer(w, false);
      return true;
    });
    const done = now.made ?? (await before());
    if (!done) throw new Error('a consent neither written nor found');
    return done;
  }

  /**
   * The picture of a signature, kept only if `claim` takes it: what refuses the act leaves neither. An
   * answer that is no refusal of ours fails the request.
   */
  async withSignature(
    { scope }: ClinicalWho,
    signature: PlanSignature,
    path: string,
    claim: (tx: Tx, fileId: string) => Promise<boolean>,
  ): Promise<void> {
    if (!isSigned(signature)) throw invalid(path, 'empty_signature');
    const bytes = await signatureImage(signature);
    const claimed: { refused: HttpException | null } = { refused: null };
    await this.files.keepSignature(
      scope,
      { bytes, createdBy: scope.userId },
      async (tx, fileId) => {
        try {
          return await claim(tx, fileId);
        } catch (err) {
          if (!(err instanceof Refused)) throw err;
          claimed.refused = err;
          return false;
        }
      },
      'consent_signature',
    );
    if (claimed.refused) throw claimed.refused;
  }

  async #held(
    tx: Tx,
    { who, id, requestId, action, body }: ConsentAsked,
  ): Promise<{ w: ConsentWriting; repeat: boolean }> {
    const at = this.clock.now();
    const command = await heldCommand(tx, who.scope.tenantId, body.commandId);
    const { row, chart } = await consentToWrite(tx, who, id);
    const member = await planMember(tx, who, at);
    const { me } = member;
    if (me === null || !mayOn(member, row, action)) throw new ApiError(403, 'forbidden');
    if (command) this.assertSame(who, command, this.#hash(id, action, body), id);
    else if (!takes(row, action) || row.version !== body.expectVersion) {
      throw new ApiError(409, 'stale');
    }
    const kept = await keptConsent(tx, id);
    const today = await this.today(tx, row.branchId);
    const w = { tx, who, member, me, at, today, requestId, chart, kept };
    return { w, repeat: command !== undefined };
  }

  /** After an act its own row is its audit; a repeat reads the consent. */
  async #answer(w: ConsentWriting, repeat: boolean): Promise<Consent> {
    const { tx, who, member, chart, requestId, kept } = w;
    const { id } = kept.row;
    if (repeat) await writeView(tx, who, consentsViewRow(who, chart.id, requestId, id));
    return consentOne(tx, member, chart, await keptConsent(tx, id));
  }

  #hash = (id: string, action: string, body: ConsentAsked['body']): string =>
    this.hashOf([action, id, { ...body, commandId: undefined }]);
  #keep({ tx, who }: ConsentWriting, { id, action, body }: ConsentAsked): Promise<void> {
    return this.keep(tx, who, body.commandId, id, this.#hash(id, action, body));
  }

  hashOf(sent: readonly unknown[]): string {
    return this.hashes.of(sent);
  }

  /** 409 unless the command was this very one of this member; `target` null: whatever it made. */
  assertSame(who: ClinicalWho, command: Command, hash: string, target: string | null): void {
    const same =
      command.kind === 'dental_consent' &&
      command.userId === who.scope.userId &&
      command.result.body === hash &&
      (target === null || command.targetId === target);
    if (!same) throw new ApiError(409, 'command_id_taken');
  }

  keep(tx: Tx, who: ClinicalWho, id: string, targetId: string, hash: string): Promise<void> {
    const { tenantId, userId } = who.scope;
    const result = { body: hash };
    return keepCommand(tx, { tenantId, id, kind: 'dental_consent', targetId, result, userId });
  }

  audit(
    {
      tx,
      who,
      at,
      requestId,
      chart,
    }: Pick<ConsentWriting, 'tx' | 'who' | 'at' | 'requestId' | 'chart'>,
    { id, kind, version }: Pick<ConsentRow, 'id' | 'kind' | 'version'>,
    event: AuditEventName,
    data: AuditData = {},
  ): Promise<void> {
    const { tenantId, userId } = who.scope;
    const actor = { tenantId, userId, requestId, at };
    return auditVisit(tx, actor, event, id, { patientId: chart.id, kind, version, ...data });
  }
}
