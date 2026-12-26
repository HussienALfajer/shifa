// Writes of appointments that meet in one instant, and the deadlocks they caused: how the tests of a
// double booking make chance happen every time.
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';

const db = () => superuserDb(workerDatabaseName());
const numberOf = async (query: ReturnType<typeof sql>): Promise<number> =>
  Number((await db().execute(query)).rows[0]?.['n']);

/**
 * Starts `send` with every write of an appointment held back, and lets them go together when all
 * `count` wait, or after a second: a slow machine then has most of the lock's 3 s left to answer.
 */
export async function atOnce(
  count: number,
  send: () => Promise<LightMyRequestResponse[]>,
): Promise<LightMyRequestResponse[]> {
  const sent = await db().transaction(async (tx) => {
    await tx.execute(sql`lock table appointment in share row exclusive mode`);
    const answers = send();
    for (const until = performance.now() + 1_000; performance.now() < until; ) {
      const held = await numberOf(sql`
        select count(distinct l.pid)::int as n from pg_locks l
        join pg_database d on d.oid = l.database
        where not l.granted and d.datname = current_database()`);
      if (held === count) break;
    }
    return { answers };
  });
  return sent.answers;
}

/** The deadlocks of this database so far; a connection reports its own as its transaction ends. */
export const deadlocks = () =>
  numberOf(
    sql`select deadlocks::int as n from pg_stat_database where datname = current_database()`,
  );
