// The platform's own WhatsApp number as its session stands (spec A-09 criteria 24, 31; A-09-02),
// on the auth path: what the gateway says of it is written here, and the phone proofs read whether
// it answers. The super admin links and unlinks it in the messaging module (shifa_platform). The
// number is the platform's own and public, never a person's.
import { Inject, Injectable } from '@nestjs/common';
import { type AuthDb, platformWhatsapp } from '@shifa/db';
import { eq, isNull, lt, or } from 'drizzle-orm';
import { AUTH_DB } from './tokens.ts';

export type PlatformSessionRow = typeof platformWhatsapp.$inferSelect;
export type PlatformSessionChange = Partial<
  Pick<
    PlatformSessionRow,
    | 'numberE164'
    | 'status'
    | 'statusAt'
    | 'linkedAt'
    | 'lastSeenAt'
    | 'gatewayDownAt'
    | 'removalOwed'
  >
>;

@Injectable()
export class PlatformNumber {
  #configured = false;

  constructor(@Inject(AUTH_DB) private readonly authDb: AuthDb) {}

  /** Called once at start when the gateway is configured; before that nothing can be proven. */
  enable(): void {
    this.#configured = true;
  }

  read(): Promise<PlatformSessionRow | null> {
    return this.authDb.withAuth(async (tx) => {
      const [row] = await tx.select().from(platformWhatsapp);
      return row ?? null;
    });
  }

  /** The number to send a code to, or null while nobody would receive it. */
  async reachable(): Promise<string | null> {
    if (!this.#configured) return null;
    const row = await this.read();
    return row?.status === 'linked' && row.gatewayDownAt === null ? row.numberE164 : null;
  }

  /** Writes what `next` makes of the row, one writer at a time; null when nothing changed. */
  change(
    next: (row: PlatformSessionRow) => PlatformSessionChange | null,
  ): Promise<PlatformSessionChange | null> {
    return this.authDb.withAuth(async (tx) => {
      const [row] = await tx.select().from(platformWhatsapp).for('update');
      if (!row) return null;
      const set = next(row);
      if (set === null) return null;
      await tx
        .update(platformWhatsapp)
        .set({ ...set, updatedAt: new Date() })
        .where(eq(platformWhatsapp.id, row.id));
      return set;
    });
  }

  /**
   * True for the one process that checks the session now; false when it was checked since, or when
   * there is none to check nor to remove at the gateway.
   */
  claimCheck(before: Date, now: Date): Promise<boolean> {
    return this.authDb.withAuth(async (tx) => {
      const taken = await tx
        .update(platformWhatsapp)
        .set({ checkedAt: now })
        .where(or(isNull(platformWhatsapp.checkedAt), lt(platformWhatsapp.checkedAt, before)))
        .returning({
          status: platformWhatsapp.status,
          removalOwed: platformWhatsapp.removalOwed,
        });
      return taken.some((row) => row.status !== 'not_linked' || row.removalOwed);
    });
  }
}
