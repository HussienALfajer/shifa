// Every table is decided for the clinic's full export (spec A-12 criteria 35–37; ADR-0062, A-12-04).
// Missing tables do not type-check; what the types cannot see is checked here: a column that could
// hold a secret is named, every link of the archive leads to a table that is in it, and a decision
// names only columns that exist.
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { exportPlan, SECRET_NAME } from '../../src/exports.ts';
import { TABLE_CLASSIFICATION } from '../../src/schema/classification.ts';
import type { ExportDecision } from '../../src/schema/export-decision.ts';
import * as schema from '../../src/schema/index.ts';

type Columns = readonly { name: string; type: string }[];
const TABLES = new Map(
  Object.values(schema).flatMap((value) => {
    if (!(value instanceof PgTable)) return [];
    const { name, columns } = getTableConfig(value);
    return [[name, columns.map((c) => ({ name: c.name, type: c.getSQLType() }))] as const];
  }),
);

/** What is undecided of one table, a line each. */
function undecided(table: string, columns: Columns, decision: ExportDecision): string[] {
  if (!decision.exported) {
    return decision.reason.trim() ? [] : [`${table}: not exported, without a reason`];
  }
  const omit = decision.omit ?? {};
  const plain = decision.plain ?? {};
  const names = columns.map((c) => c.name);
  return [
    ...columns
      .filter((c) => c.type === 'bytea' || SECRET_NAME.test(c.name))
      .filter((c) => !omit[c.name]?.trim() && (c.type === 'bytea' || !plain[c.name]?.trim()))
      .map((c) => `${table}.${c.name}: say in export-decisions.ts what becomes of it`),
    ...[...Object.keys(omit), ...Object.keys(plain)]
      .filter((name) => !names.includes(name))
      .map((name) => `${table}.${name}: decided, but there is no such column`),
  ];
}

describe('the export decision of every table', () => {
  it('covers the schema: each table and each column that could hold a secret', () => {
    expect([...TABLES.keys()].sort()).toEqual(Object.keys(TABLE_CLASSIFICATION).sort());
    const found = [...TABLES].flatMap(([table, columns]) =>
      undecided(
        table,
        columns,
        TABLE_CLASSIFICATION[table]?.export ?? { exported: false, reason: '' },
      ),
    );
    expect(found).toEqual([]);
  });

  it('fails a new column of those kinds, and a decision about one that is gone (red cases)', () => {
    const columns = ['id', 'token_hash', 'sealed', 'api_key', 'command_id', 'name'].map((name) => ({
      name,
      type: name === 'sealed' ? 'bytea' : 'text',
    }));
    expect(undecided('probe', columns, { exported: true, plain: { sealed: 'x' } })).toHaveLength(4);
    const gone = { exported: true, omit: { gone: 'x' } } as const;
    expect(undecided('probe', [{ name: 'id', type: 'uuid' }], gone)).toEqual([
      'probe.gone: decided, but there is no such column',
    ]);
    expect(undecided('probe', columns, { exported: false, reason: ' ' })).toHaveLength(1);
  });

  it('every link leads into the archive, without clinical content too', () => {
    const { tables } = exportPlan();
    const holds = (kept: typeof tables) => {
      const names = new Map(kept.map((t) => [t.name, t.columns.map((c) => c.name)]));
      return kept.flatMap((t) =>
        t.columns
          .filter((c) => c.link && !names.get(c.link.table)?.includes(c.link.column))
          .map((c) => `${t.name}.${c.name} → ${c.link?.table ?? ''}`),
      );
    };
    // An account of the platform is one person across clinics: `membership.user_id` names them here.
    expect(holds(tables)).toEqual(['membership.user_id → user']);
    expect(holds(tables.filter((t) => !t.clinical))).toEqual(['membership.user_id → user']);
  });

  it('never the secrets, sessions, tokens or the line of exports itself', () => {
    const { tables, leftOut } = exportPlan();
    const names = tables.map((t) => t.name);
    for (const never of [
      'user',
      'account',
      'session',
      'two_factor',
      'setup_link',
      'tenant_storage',
    ]) {
      expect(names).not.toContain(never);
      expect(leftOut.map((t) => t.name)).toContain(never);
    }
    const columns = tables.flatMap((t) => t.columns.map((c) => c.name));
    for (const never of [
      'wrapped_key',
      'name_sealed',
      'token_hash',
      'handoff_token_hash',
      'tenant_id',
    ]) {
      expect(columns).not.toContain(never);
    }
    expect(columns.filter((c) => c.endsWith('command_id'))).toEqual([]);
  });
});
