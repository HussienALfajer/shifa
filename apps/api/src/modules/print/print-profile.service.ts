// «طباعتي» (spec A-08 criteria 30, 31, 35, 53; OD-262; slice A-08-02; the screen contract's rows): the
// signed-in doctor's own title, specialty, number, signature and stamp in the active clinic. Every
// query names the member of the scope's own user, so nobody else's profile or picture is ever
// reached: no route takes a member's id. A picture is unreachable once the doctor stops writing
// notes in the clinic, since the key is asked for on every read.
// Audit rows name the version and the fields, never their words; for a picture, which one.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  PrintProfile,
  SavePrintProfileRequest,
  SigningImage,
  SigningImageKind,
} from '@shifa/contracts';
import {
  type AuditEventName,
  auditEvent,
  doctorPrintProfile,
  membership,
  type Tx,
} from '@shifa/db';
import { eq, sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { type FileBytes, StoredFiles } from '../files/index.ts';

type ProfileRow = typeof doctorPrintProfile.$inferSelect;
interface Me {
  readonly id: string;
  readonly name: string;
}

const imageOf = (row: ProfileRow | null, kind: SigningImageKind): SigningImage | null => {
  if (!row) return null;
  const [fileId, clean] =
    kind === 'signature'
      ? [row.signatureFileId, row.signatureClean]
      : [row.stampFileId, row.stampClean];
  return fileId === null ? null : { fileId, clean };
};

const view = ({ name }: Me, row: ProfileRow | null): PrintProfile => ({
  name,
  title: row?.title ?? 'dr',
  specialty: row?.specialty ?? null,
  licenceKind: row?.licenceKind ?? 'licence',
  licence: row?.licence ?? null,
  signature: imageOf(row, 'signature'),
  stamp: imageOf(row, 'stamp'),
  defaultSigning: row?.defaultSigning ?? 'hand',
  version: row?.version ?? 0,
});

@Injectable()
export class PrintProfileService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(StoredFiles) private readonly files: StoredFiles,
  ) {}

  read(scope: RequestScope): Promise<PrintProfile> {
    return this.tenants.run(scope, async (tx) => {
      const me = await this.#me(tx, scope);
      return view(me, await this.#row(tx, me));
    });
  }

  save(
    scope: RequestScope,
    { expectVersion, signature, stamp, ...texts }: SavePrintProfileRequest,
    requestId: string,
  ): Promise<PrintProfile> {
    return this.tenants.run(scope, async (tx) => {
      const me = await this.#me(tx, scope);
      const row = await this.#held(tx, me, expectVersion);
      const before = view(me, row);
      const after = {
        ...texts,
        signature: signature ?? before.signature,
        stamp: stamp ?? before.stamp,
      };
      if (after.defaultSigning === 'image' && after.signature === null) {
        throw new RequestValidationError([
          { path: 'body.defaultSigning', code: 'custom', reason: 'no_signature_image' },
        ]);
      }
      const keys = Object.keys(after) as (keyof typeof after)[];
      const fields = keys.filter((k) => JSON.stringify(after[k]) !== JSON.stringify(before[k]));
      if (row && fields.length === 0) return before;
      for (const purpose of ['signature', 'stamp'] as const) {
        const fileId = after[purpose]?.fileId;
        if (fileId === undefined || fileId === before[purpose]?.fileId) continue;
        // Only the picture this doctor sent for this use, once.
        const taken = await this.files.take(tx, scope, fileId, { purpose });
        if (!taken) throw new ApiError(404, 'file_not_found');
      }
      const saved = await this.#write(tx, scope, me, {
        ...texts,
        signatureFileId: after.signature?.fileId ?? null,
        signatureClean: after.signature?.clean ?? true,
        stampFileId: after.stamp?.fileId ?? null,
        stampClean: after.stamp?.clean ?? true,
        version: expectVersion + 1,
        updatedAt: this.clock.now(),
      });
      await this.#audit(tx, scope, requestId, 'clinical.print_profile_changed', saved, { fields });
      return view(me, saved);
    });
  }

  /** One's own picture as it is printed. */
  async image(scope: RequestScope, kind: SigningImageKind): Promise<FileBytes> {
    const image = await this.tenants.run(scope, async (tx) =>
      imageOf(await this.#row(tx, await this.#me(tx, scope)), kind),
    );
    if (!image) throw new NotFoundException();
    return this.files.printed(scope, image.fileId, kind, { clean: image.clean });
  }

  /** Gone at once (criterion 53); without a signature the doctor signs by hand again. */
  removeImage(
    scope: RequestScope,
    kind: SigningImageKind,
    expectVersion: number,
    requestId: string,
  ): Promise<PrintProfile> {
    return this.tenants.run(scope, async (tx) => {
      const me = await this.#me(tx, scope);
      const row = await this.#held(tx, me, expectVersion);
      if (!row || !imageOf(row, kind)) throw new NotFoundException();
      const saved = await this.#write(tx, scope, me, {
        ...row,
        ...(kind === 'signature'
          ? { signatureFileId: null, signatureClean: true, defaultSigning: 'hand' as const }
          : { stampFileId: null, stampClean: true }),
        version: expectVersion + 1,
        updatedAt: this.clock.now(),
      });
      await this.#audit(tx, scope, requestId, 'clinical.print_image_removed', saved, { kind });
      return view(me, saved);
    });
  }

  /** The member the signed-in person is here; 404 to one who is none (a support session). */
  async #me(tx: Tx, { userId }: RequestScope): Promise<Me> {
    const [me] = await tx
      .select({ id: membership.id, name: membership.displayName })
      .from(membership)
      .where(eq(membership.userId, userId));
    if (!me) throw new NotFoundException();
    return me;
  }

  async #row(tx: Tx, me: Me): Promise<ProfileRow | null> {
    const [row] = await tx
      .select()
      .from(doctorPrintProfile)
      .where(eq(doctorPrintProfile.memberId, me.id));
    return row ?? null;
  }

  /** The profile at the version the doctor saw; their saves run one at a time from here on. */
  async #held(tx: Tx, me: Me, expectVersion: number): Promise<ProfileRow | null> {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('doctor_print_profile'), hashtext(${me.id}))`,
    );
    const row = await this.#row(tx, me);
    if ((row?.version ?? 0) !== expectVersion) {
      throw row
        ? ApiError.stale({ updatedAt: row.updatedAt.toISOString(), updatedByName: me.name })
        : new ApiError(409, 'stale');
    }
    return row;
  }

  async #write(
    tx: Tx,
    { tenantId }: RequestScope,
    me: Me,
    row: Omit<ProfileRow, 'tenantId' | 'memberId'> & Partial<Pick<ProfileRow, 'memberId'>>,
  ): Promise<ProfileRow> {
    const { title, specialty, licenceKind, licence, defaultSigning, version, updatedAt } = row;
    const { signatureFileId, signatureClean, stampFileId, stampClean } = row;
    const set = {
      title,
      specialty,
      licenceKind,
      licence,
      signatureFileId,
      signatureClean,
      stampFileId,
      stampClean,
      defaultSigning,
      version,
      updatedAt,
    };
    const [saved] = await tx
      .insert(doctorPrintProfile)
      .values({ tenantId, memberId: me.id, ...set })
      .onConflictDoUpdate({
        target: [doctorPrintProfile.tenantId, doctorPrintProfile.memberId],
        set,
      })
      .returning();
    if (!saved) throw new Error('print profile not written');
    return saved;
  }

  async #audit(
    tx: Tx,
    { tenantId, userId }: RequestScope,
    requestId: string,
    event: AuditEventName,
    { memberId, version }: ProfileRow,
    data: { fields: readonly string[] } | { kind: SigningImageKind },
  ): Promise<void> {
    await tx.insert(auditEvent).values({
      tenantId,
      actorId: userId,
      targetId: memberId,
      event,
      requestId,
      data: { version, ...data },
    });
  }
}
