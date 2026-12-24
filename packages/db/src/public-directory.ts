// The public site's lookup (A-11a-02, ADR-0063): an address typed by a stranger → the clinic it
// belongs to and its published copy, before any clinic is known. One statement on shifa_app's pool
// with every `app.*` setting cleared: both tables are public by nature and show no other row's
// tenant data. The caller then opens the clinic's scope for what the copy does not hold.
import { and, eq, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { type ShifaDb, withoutContext } from './client.ts';
import { publicAddress, publishedClinic } from './schema/public-directory.ts';

export interface FoundPublicClinic {
  clinicId: string;
  /** The clinic's address now: another one than asked is a redirect. */
  address: string;
  /** Of the asked address when it is an old one. */
  redirectsUntil: Date | null;
  /** Null before the first copy was written. */
  copy: { content: unknown; builtAt: Date } | null;
}

const ADDRESS = /^[a-z0-9-]{3,30}$/;

export async function lookupPublicClinic(
  db: ShifaDb,
  address: string,
): Promise<FoundPublicClinic | null> {
  if (!ADDRESS.test(address)) return null;
  const now = alias(publicAddress, 'now_address');
  const [row] = await withoutContext(db, (tx) =>
    tx
      .select({
        clinicId: publicAddress.clinicId,
        address: now.address,
        redirectsUntil: publicAddress.redirectsUntil,
        content: publishedClinic.content,
        builtAt: publishedClinic.builtAt,
      })
      .from(publicAddress)
      .innerJoin(now, and(eq(now.clinicId, publicAddress.clinicId), isNull(now.redirectsUntil)))
      .leftJoin(publishedClinic, eq(publishedClinic.clinicId, publicAddress.clinicId))
      .where(eq(publicAddress.address, address))
      .limit(1),
  );
  if (!row) return null;
  return {
    clinicId: row.clinicId,
    address: row.address,
    redirectsUntil: row.redirectsUntil,
    copy: row.builtAt === null ? null : { content: row.content, builtAt: row.builtAt },
  };
}

/** Writes the clinic's own copy; one built from an older read never takes a newer one's place. */
export const newerCopyOnly = sql`excluded.built_at >= ${publishedClinic.builtAt}`;
