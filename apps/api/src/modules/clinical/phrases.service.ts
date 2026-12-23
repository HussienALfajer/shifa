// «عباراتي» and the platform's phrases (spec A-07 criteria 6, 41, 60; slice A-07-06). A person's own
// phrases follow them to every clinic: the rows have no clinic and row security shows a person only
// theirs, so the queries here filter on the person's id to say so, not to enforce it. The person's
// writes run one at a time. A deleted phrase stays ten seconds for «تراجع», then goes for good with
// the person's next write. The platform's show only while a reviewed version of the list is live.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type PhraseVersion, visitNoteTemplate } from '@shifa/clinical-templates';
import {
  type AddPhraseRequest,
  type ChangePhraseRequest,
  type DoctorPhrase,
  type OrderPhrasesRequest,
  PHRASE_RULES,
  type PhraseBook,
} from '@shifa/contracts';
import { doctorHiddenPhrase, doctorPhrase, type Tx } from '@shifa/db';
import { and, asc, eq, lt, sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { listState } from '../clinical-lists/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { squashed } from './diagnosis-list.ts';
import { heldCommand, keepCommand } from './visit-store.ts';

/** Injection token of the published phrase versions, oldest first (production's by default). */
export const PHRASE_LISTS = Symbol('PHRASE_LISTS');

type PhraseRow = typeof doctorPhrase.$inferSelect;

const view = (row: PhraseRow): DoctorPhrase => ({
  id: row.id,
  linkId: row.linkId,
  label: row.label,
  text: row.text,
  position: row.position,
  useCount: row.useCount,
  lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
  version: row.version,
});

const invalid = (field: string, reason: 'unknown_link_id' | 'ids_mismatch') =>
  new RequestValidationError([{ path: `body.${field}`, code: 'custom', reason }]);

function assertSection(linkId: string): void {
  if (!visitNoteTemplate().sections.some((s) => s.linkId === linkId)) {
    throw invalid('linkId', 'unknown_link_id');
  }
}

const own = (userId: string, id: string) =>
  and(eq(doctorPhrase.userId, userId), eq(doctorPhrase.id, id));

/** The person's phrases in their order, the deleted ones that can still be restored too. */
const phrasesOf = (tx: Tx, userId: string): Promise<PhraseRow[]> =>
  tx
    .select()
    .from(doctorPhrase)
    .where(eq(doctorPhrase.userId, userId))
    .orderBy(asc(doctorPhrase.position), asc(doctorPhrase.createdAt), asc(doctorPhrase.id));

/** Room in the section (409 `phrase_limit`) for words it does not have (409 `duplicate_phrase`). */
function assertFits(
  held: readonly PhraseRow[],
  { id, linkId, text }: { id: string | null; linkId: string; text: string },
): void {
  const others = held.filter((p) => p.linkId === linkId && p.deletedAt === null && p.id !== id);
  if (others.some((p) => squashed(p.text) === squashed(text))) {
    throw new ApiError(409, 'duplicate_phrase');
  }
  if (others.length >= PHRASE_RULES.sectionMax) throw new ApiError(409, 'phrase_limit');
}

/** After every phrase of the section, one that may still be restored too. */
const lastPosition = (held: readonly PhraseRow[], linkId: string): number =>
  Math.max(-1, ...held.filter((p) => p.linkId === linkId).map((p) => p.position)) + 1;

@Injectable()
export class PhrasesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(PHRASE_LISTS) private readonly lists: readonly PhraseVersion[],
  ) {}

  book(scope: RequestScope, templateUrl: string): Promise<PhraseBook> {
    const template = visitNoteTemplate();
    if (template.url !== templateUrl) throw new NotFoundException();
    return this.tenants.run(scope, async (tx) => {
      const { live, hidden } = await listState(tx, 'phrases');
      const list = hidden ? undefined : this.lists.find((l) => l.version === live);
      const mine = (await phrasesOf(tx, scope.userId)).filter((p) => p.deletedAt === null);
      const hiddenRows = await tx
        .select({ id: doctorHiddenPhrase.phraseId })
        .from(doctorHiddenPhrase)
        .where(eq(doctorHiddenPhrase.userId, scope.userId));
      const hiddenIds = new Set(hiddenRows.map((r) => r.id));
      return {
        sections: template.sections.map(({ linkId }) => {
          const kept = mine.filter((p) => p.linkId === linkId).map(view);
          return {
            linkId,
            count: kept.length,
            limit: PHRASE_RULES.sectionMax,
            mine: kept,
            platform: (list?.items ?? [])
              .filter((p) => p.linkId === linkId)
              .map(({ id, text }) => ({ id, text, hidden: hiddenIds.has(id) })),
          };
        }),
        listVersion: list?.version ?? null,
      };
    });
  }

  add(
    scope: RequestScope,
    { linkId, label = null, text }: AddPhraseRequest,
  ): Promise<DoctorPhrase> {
    assertSection(linkId);
    return this.#write(scope, async (tx, held, at) => {
      assertFits(held, { id: null, linkId, text });
      const [row] = await tx
        .insert(doctorPhrase)
        .values({
          userId: scope.userId,
          linkId,
          label,
          text,
          position: lastPosition(held, linkId),
          createdAt: at,
          updatedAt: at,
        })
        .returning();
      if (!row) throw new Error('phrase not written');
      return view(row);
    });
  }

  change(
    scope: RequestScope,
    id: string,
    { expectVersion, ...set }: ChangePhraseRequest,
  ): Promise<DoctorPhrase> {
    if (set.linkId !== undefined) assertSection(set.linkId);
    return this.#write(scope, async (tx, held, at) => {
      const current = held.find((p) => p.id === id && p.deletedAt === null);
      if (!current) throw new NotFoundException();
      if (current.version !== expectVersion) {
        // Only the person changes their phrases: no name to tell.
        throw ApiError.stale({
          updatedAt: current.updatedAt.toISOString(),
          updatedByName: null,
        });
      }
      const next = {
        linkId: set.linkId ?? current.linkId,
        label: set.label === undefined ? current.label : set.label,
        text: set.text ?? current.text,
      };
      const moved = next.linkId !== current.linkId;
      if (!moved && next.label === current.label && next.text === current.text) {
        return view(current);
      }
      if (moved || next.text !== current.text) assertFits(held, { id, ...next });
      const [row] = await tx
        .update(doctorPhrase)
        .set({
          ...next,
          ...(moved ? { position: lastPosition(held, next.linkId) } : {}),
          version: current.version + 1,
          updatedAt: at,
        })
        .where(own(scope.userId, id))
        .returning();
      if (!row) throw new Error('phrase not changed');
      return view(row);
    });
  }

  order(scope: RequestScope, { linkId, ids }: OrderPhrasesRequest): Promise<void> {
    assertSection(linkId);
    return this.#write(scope, async (tx, held) => {
      const section = held.filter((p) => p.linkId === linkId && p.deletedAt === null);
      const known = new Set(section.map((p) => p.id));
      const exact =
        ids.length === known.size &&
        new Set(ids).size === ids.length &&
        ids.every((id) => known.has(id));
      if (!exact) throw invalid('ids', 'ids_mismatch');
      for (const [position, id] of ids.entries()) {
        await tx.update(doctorPhrase).set({ position }).where(own(scope.userId, id));
      }
    });
  }

  remove(scope: RequestScope, id: string): Promise<void> {
    return this.#write(scope, async (tx, held, at) => {
      const current = held.find((p) => p.id === id && p.deletedAt === null);
      if (!current) throw new NotFoundException();
      await tx.update(doctorPhrase).set({ deletedAt: at }).where(own(scope.userId, id));
    });
  }

  restore(scope: RequestScope, id: string): Promise<DoctorPhrase> {
    return this.#write(scope, async (tx, held) => {
      // Gone for good, or never this person's: the answer does not say which.
      const current = held.find((p) => p.id === id);
      if (!current) throw new ApiError(410, 'gone');
      if (current.deletedAt === null) return view(current);
      assertFits(held, current);
      const [row] = await tx
        .update(doctorPhrase)
        .set({ deletedAt: null })
        .where(own(scope.userId, id))
        .returning();
      if (!row) throw new Error('phrase not restored');
      return view(row);
    });
  }

  used(scope: RequestScope, id: string, commandId: string): Promise<void> {
    const { tenantId, userId } = scope;
    const hash = this.hashes.of([id]);
    return this.#write(scope, async (tx, held, at) => {
      const command = await heldCommand(tx, tenantId, commandId);
      if (command) {
        const same =
          command.kind === 'phrase_used' &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
        return;
      }
      if (!held.some((p) => p.id === id && p.deletedAt === null)) throw new NotFoundException();
      await tx
        .update(doctorPhrase)
        .set({ useCount: sql`${doctorPhrase.useCount} + 1`, lastUsedAt: at })
        .where(own(userId, id));
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'phrase_used',
        targetId: id,
        result: { body: hash },
        userId,
      });
    });
  }

  hide(scope: RequestScope, phraseId: string): Promise<void> {
    if (!this.lists.some((l) => l.items.some((p) => p.id === phraseId))) {
      throw new NotFoundException();
    }
    return this.tenants.run(scope, async (tx) => {
      await tx
        .insert(doctorHiddenPhrase)
        .values({ userId: scope.userId, phraseId, hiddenAt: this.clock.now() })
        .onConflictDoNothing();
    });
  }

  show(scope: RequestScope, phraseId: string): Promise<void> {
    return this.tenants.run(scope, async (tx) => {
      const { userId } = doctorHiddenPhrase;
      await tx
        .delete(doctorHiddenPhrase)
        .where(and(eq(userId, scope.userId), eq(doctorHiddenPhrase.phraseId, phraseId)));
    });
  }

  /** A write over the person's phrases, one at a time, the expired deletions gone first. */
  #write<T>(
    scope: RequestScope,
    write: (tx: Tx, held: readonly PhraseRow[], at: Date) => Promise<T>,
  ): Promise<T> {
    const { userId } = scope;
    return this.tenants.run(scope, async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('doctor_phrase'), hashtext(${userId}))`,
      );
      const at = this.clock.now();
      const expired = new Date(at.getTime() - PHRASE_RULES.undoSeconds * 1000);
      await tx
        .delete(doctorPhrase)
        .where(and(eq(doctorPhrase.userId, userId), lt(doctorPhrase.deletedAt, expired)));
      return write(tx, await phrasesOf(tx, userId), at);
    });
  }
}
