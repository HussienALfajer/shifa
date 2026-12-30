// Which text a consent of a kind is started with (spec B-02c criteria 1 to 4; slice B-02-09): the
// clinic's own that is in use, else Shifa's, which clinics have once a dentist and a lawyer reviewed
// the same version. «نصوص الموافقات» reads and writes the clinic's own: the owner or a dentist.
import { Inject, Injectable } from '@nestjs/common';
import type { ConsentTextList } from '@shifa/clinical-templates';
import {
  type ArchiveConsentTextRequest,
  CONSENT_RULES,
  ConsentKind,
  type ConsentKindTexts,
  type ConsentTexts as ConsentTextsView,
  type ConsentWords,
  type SaveConsentTextRequest,
} from '@shifa/contracts';
import type { AuditEventName, Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { userNames } from '../billing/index.ts';
import {
  auditVisit,
  type ClinicalWho,
  DENTAL_PACK,
  heldCommand,
  isDentist,
  keepCommand,
} from '../clinical/index.ts';
import { listState } from '../clinical-lists/index.ts';
import { featureOn } from '../entitlements/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { MemberLimit } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { signedCounts } from './consent-store.ts';
import {
  type ConsentTextRow,
  consentTextRows,
  holdLastText,
  insertText,
  wordsOfText,
} from './consent-texts-store.ts';

/** Injection token of Shifa's own texts, oldest first (production's by default). */
export const CONSENT_TEXT_LISTS = Symbol('CONSENT_TEXT_LISTS');
export type ConsentTextLists = readonly ConsentTextList[];

/** A text as a consent keeps it, with the row it came from; null: Shifa's. */
export interface OfferedText {
  readonly words: ConsentWords;
  readonly textId: string | null;
}

@Injectable()
export class ConsentTexts {
  readonly #limit: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(CONSENT_TEXT_LISTS) private readonly lists: ConsentTextLists,
  ) {
    this.#limit = new MemberLimit({ max: CONSENT_RULES.writesPerMinute, windowMs: 60_000 }, clock);
  }

  /** Shifa's own as clinics have them now; empty while the list is hidden or was never opened. */
  async #ofShifa(tx: Tx): Promise<ReadonlyMap<ConsentKind, ConsentWords>> {
    const { live, hidden } = await listState(tx, 'consent_texts');
    const list = hidden ? undefined : this.lists.find((l) => l.version === live);
    return new Map(
      (list?.items ?? []).map(({ kind, title, parts, statement }) => [
        kind,
        {
          ...{ source: 'shifa' as const, version: list?.version ?? '', title, statement },
          parts: { ...parts },
        },
      ]),
    );
  }

  /** What a consent started now would say, by its kind; the clinic's own first. */
  async offered(tx: Tx): Promise<ReadonlyMap<ConsentKind, OfferedText>> {
    const rows = await consentTextRows(tx);
    const shifa = await this.#ofShifa(tx);
    const all = new Map<ConsentKind, OfferedText>();
    for (const kind of ConsentKind.options) {
      const own = rows.find((r) => r.kind === kind);
      const words = own ? wordsOfText(own) : null;
      const theirs = shifa.get(kind);
      if (own && words) all.set(kind, { words, textId: own.id });
      else if (theirs) all.set(kind, { words: theirs, textId: null });
    }
    return all;
  }

  /** By the clinic's owner, or a dentist of it; never in a support session. */
  async mayWrite(tx: Tx, who: ClinicalWho): Promise<boolean> {
    const { permissions, principal, scope } = who;
    if (principal.support !== undefined) return false;
    if (!(await featureOn(tx, scope.tenantId, DENTAL_PACK, this.clock.now()))) return false;
    if (permissions.holds(principal, 'clinical.setup.manage')) return true;
    if (!permissions.holds(principal, 'clinical.notes.write')) return false;
    const me = await memberOfUser(tx, scope.userId);
    return me !== null && (await isDentist(tx, me));
  }

  read(who: ClinicalWho): Promise<ConsentTextsView> {
    return this.tenants.run(who.scope, async (tx) => ({
      kinds: await this.#views(tx, ConsentKind.options),
      mayWrite: await this.mayWrite(tx, who),
    }));
  }

  async #views(tx: Tx, kinds: readonly ConsentKind[]): Promise<ConsentKindTexts[]> {
    const rows = await consentTextRows(tx);
    const shifa = await this.#ofShifa(tx);
    const signed = await signedCounts(tx);
    const names = await userNames(
      tx,
      rows.map((r) => r.createdBy),
    );
    return kinds.map((kind) => {
      const own = rows.filter((r) => r.kind === kind);
      const [last] = own;
      return {
        ...{ kind, revision: last?.seq ?? 0, shifa: shifa.get(kind) ?? null },
        versions: own.flatMap((row) => {
          const words = wordsOfText(row);
          if (!words || row.version === null) return [];
          return [
            {
              ...{ version: row.version, title: words.title, parts: words.parts },
              ...{ statement: words.statement, at: row.createdAt.toISOString() },
              byName: names.get(row.createdBy) ?? null,
              signedCount: signed.get(row.id) ?? 0,
              current: row.id === last?.id,
            },
          ];
        }),
      };
    });
  }

  save(
    who: ClinicalWho,
    kind: ConsentKind,
    body: SaveConsentTextRequest,
    requestId: string,
  ): Promise<ConsentKindTexts> {
    const { title, parts, statement } = body;
    const asked = {
      kind,
      what: 'save',
      body,
      requestId,
      event: 'dental.consent_text_saved',
    } as const;
    return this.#write(who, asked, (_last, versions) => ({
      ...{ version: versions + 1, title, parts: { ...parts }, statement },
    }));
  }

  /** «أرشفة»: Shifa's, if there is one, is offered again. */
  archive(
    who: ClinicalWho,
    kind: ConsentKind,
    body: ArchiveConsentTextRequest,
    requestId: string,
  ): Promise<ConsentKindTexts> {
    const event = 'dental.consent_text_archived';
    return this.#write(who, { kind, what: 'archive', body, requestId, event }, (last) => {
      if ((last?.version ?? null) === null) throw new ApiError(409, 'stale');
      return { version: null, title: null, parts: null, statement: null };
    });
  }

  #write(
    who: ClinicalWho,
    {
      kind,
      what,
      body,
      requestId,
      event,
    }: {
      readonly kind: ConsentKind;
      readonly what: string;
      readonly body: { readonly commandId: string; readonly expectVersion: number };
      readonly requestId: string;
      readonly event: AuditEventName;
    },
    next: (
      last: ConsentTextRow | undefined,
      versions: number,
    ) => Pick<ConsentTextRow, 'version' | 'title' | 'parts' | 'statement'>,
  ): Promise<ConsentKindTexts> {
    if (!this.#limit.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const { tenantId, userId } = who.scope;
    const { commandId, expectVersion } = body;
    const hash = this.hashes.of([what, kind, { ...body, commandId: undefined }]);
    return this.tenants.run(who.scope, async (tx) => {
      if (!(await this.mayWrite(tx, who))) {
        const pack = await featureOn(tx, tenantId, DENTAL_PACK, this.clock.now());
        throw new ApiError(403, pack ? 'forbidden' : 'feature_unavailable');
      }
      const command = await heldCommand(tx, tenantId, commandId);
      if (command) {
        const same =
          command.kind === 'consent_text' &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
      } else {
        const { last, versions } = await holdLastText(tx, tenantId, kind);
        if ((last?.seq ?? 0) !== expectVersion) throw new ApiError(409, 'stale');
        const at = this.clock.now();
        const row = await insertText(tx, {
          ...{ tenantId, kind, seq: expectVersion + 1, ...next(last, versions) },
          ...{ createdBy: userId, createdAt: at },
        });
        await keepCommand(tx, {
          ...{ tenantId, id: commandId, kind: 'consent_text', targetId: row.id, userId },
          result: { body: hash },
        });
        await auditVisit(tx, { tenantId, userId, requestId }, event, row.id, {
          ...{ kind, version: row.version ?? versions },
        });
      }
      const [view] = await this.#views(tx, [kind]);
      if (!view) throw new Error('a kind of consent without its texts');
      return view;
    });
  }
}
