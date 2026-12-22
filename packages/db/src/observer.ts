// What a pool tells whoever watches it (the API's metrics): the wait for a connection, each query's
// operation, table, time and rows returned, and the pool's state. Never the statement or a value:
// the operation is one of a fixed list and the table one of the schema's own names.
import { TABLE_CLASSIFICATION } from './schema/classification.ts';

export interface PoolState {
  /** Connections running a transaction. */
  used: number;
  idle: number;
  /** Requests waiting for a connection: above 0 for long, the pool is the bottleneck. */
  waiting: number;
}

export interface QueryFacts {
  operation: string;
  table?: string;
  ms: number;
  /** Rows returned or changed; absent when the query failed. */
  rows?: number;
}

export interface DbObserver {
  /** Called once, when the pool is made. */
  pool(read: () => PoolState): void;
  waited(ms: number): void;
  queried(query: QueryFacts): void;
}

const OPERATION =
  /^\s*(select|insert|update|delete|with|begin|commit|rollback|savepoint|release)\b/i;
const TABLE = /\b(?:from|into|update|join)\s+(?:only\s+)?(?:"?public"?\.)?"?([a-z_]+)"?/gi;

/** The operation and first table of the schema a statement names. */
export function statementFacts(text: string): { operation: string; table?: string } {
  const operation = OPERATION.exec(text)?.[1]?.toUpperCase() ?? 'OTHER';
  for (const [, name] of text.matchAll(TABLE)) {
    const table = name?.toLowerCase();
    if (table !== undefined && Object.hasOwn(TABLE_CLASSIFICATION, table)) {
      return { operation, table };
    }
  }
  return { operation };
}
