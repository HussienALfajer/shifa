// An amount shared by weight so that the shares add up to it exactly (spec A-12 criterion 10): each
// takes what the running total of the weights has reached, rounded, less what the ones before it
// took. One rule for every share the reports make (a receipt's base value among its allocations, an
// invoice's among its lines), written twice, once in SQL for a period's rows (one pass over them)
// and once here for one list; a property test holds the two together. A-12-03 pays doctors by the
// same shares.
import { type SQL, sql } from 'drizzle-orm';

const abs = (n: bigint): bigint => (n < 0n ? -n : n);

/** The share of each of `weights` (whole, their sign ignored) in `total`, in their order. */
export function shareByWeight(total: bigint, weights: readonly bigint[]): bigint[] {
  const all = weights.reduce((s, w) => s + abs(w), 0n);
  if (all === 0n) return weights.map(() => 0n);
  /** What the first weights, adding up to `sum`, take together: half up. */
  const upTo = (sum: bigint): bigint => (2n * abs(total) * sum + all) / (2n * all);
  let sum = 0n;
  return weights.map((w) => {
    const before = upTo(sum);
    sum += abs(w);
    const share = upTo(sum) - before;
    return total < 0n ? -share : share;
  });
}

export interface ShareInput {
  /** What to read: a CTE's name or a subquery in brackets. */
  from: SQL;
  /** The columns that name one amount shared (all of its rows carry the same `total`). */
  pool: SQL;
  /** The order among a pool's rows; it must leave no tie. */
  order: SQL;
  weight: SQL;
  /**
   * A whole amount; null shares null (an amount without a rate). It may use the sum of the pool's
   * weights, the column `"<as>_all"`.
   */
  total: SQL;
  /** The new column. */
  as: string;
}

/**
 * The rows of `from` with their share of `total` in a new column, as a `select` for a CTE. `div`
 * keeps NUMERIC exact; a weight may carry a rate's decimals. `offset 0` keeps PostgreSQL from
 * working a step out again wherever the next one names it.
 */
export function sharedRows({ from, pool, order, weight, total, as }: ShareInput): SQL {
  const col = (suffix: string) => sql.raw(`"${as}${suffix}"`);
  const w = col('_weight');
  const all = col('_all');
  const sum = col('_sum');
  const amount = col('_total');
  const upTo = (part: SQL) => sql`div(2 * abs(${amount}) * ${part} + ${all}, 2 * ${all})`;
  return sql`
    select s2.*, case when ${amount} is null then null when ${all} = 0 then 0
      when ${w} = ${all} then ${amount}
      -- The same answer as below without its divisions: each takes its own whole weight.
      when abs(${amount}) = ${all} and scale(${sum}) = 0 and scale(${w}) = 0 then sign(${amount}) * ${w}
      -- The first takes from nothing and the last up to the whole: no division for those ends.
      else sign(${amount}) * (case when ${sum} = ${all} then abs(${amount}) else ${upTo(sum)} end
        - case when ${sum} = ${w} then 0 else ${upTo(sql`(${sum} - ${w})`)} end) end as ${sql.raw(`"${as}"`)}
    from (
      select s1.*, (${total})::numeric as ${amount}
      from (
        select sw.*, sum(${w}) over (partition by ${pool}) as ${all},
          sum(${w}) over (partition by ${pool} order by ${order} rows unbounded preceding) as ${sum}
        from (select s0.*, abs(${weight})::numeric as ${w} from ${from} s0 offset 0) sw
      ) s1
      offset 0
    ) s2`;
}
