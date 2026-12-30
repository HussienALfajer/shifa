// A plan's money once it is on an invoice (spec B-02b criteria 7, 12, 13, 17–21): the line of a
// treatment at the terms agreed, what taking units off a line gives back, which lines then hold more
// than they cost, and the installments that are left. Whole minor units, no rounding lost.
const least = (a: bigint, b: bigint) => (a < b ? a : b);
const sum = <T>(all: readonly T[], of: (one: T) => bigint) => all.reduce((n, x) => n + of(x), 0n);

/** `amount` × `part` / `whole`, half up. */
const shareOf = (amount: bigint, part: number, whole: number): bigint => {
  const w = BigInt(whole);
  return (2n * amount * BigInt(part) + w) / (2n * w);
};

export interface AgreedTerms {
  readonly unitPrice: bigint;
  readonly count: number;
  /** All that is off: its own discount and its part of the total's. */
  readonly off: bigint;
}
/** What `count` units of a treatment cost: the unit price agreed, and the same share off (criterion 7). */
export function lineOfTerms(
  terms: AgreedTerms,
  count: number,
): { readonly gross: bigint; readonly off: bigint; readonly net: bigint } {
  const gross = terms.unitPrice * BigInt(count);
  const off = least(shareOf(terms.off, count, terms.count), gross);
  return { gross, off, net: gross - off };
}

/** An issued line as reductions find it. */
export interface CutLine {
  readonly id: string;
  /** After every discount, as issued. */
  readonly net: bigint;
  readonly units: number;
  /** Units taken off before. */
  readonly gone: number;
  /** What was collected on it, refunds and moves counted. */
  readonly held: bigint;
}
export interface Cut {
  readonly id: string;
  readonly units: number;
}
export interface CutPart {
  readonly id: string;
  readonly units: number;
  readonly amount: bigint;
}
/** What a line still costs with `gone` of its units off. */
export const costOf = ({ net, units, gone }: Pick<CutLine, 'net' | 'units' | 'gone'>): bigint =>
  gone >= units ? 0n : net - shareOf(net, gone, units);

/** What each line loses: units of it, never more than it has left (criterion 17). */
export function cutLines(lines: readonly CutLine[], cuts: readonly Cut[]): CutPart[] {
  return cuts.map(({ id, units }) => {
    const line = lines.find((l) => l.id === id);
    if (!line || units < 1 || line.gone + units > line.units) {
      throw new RangeError('more units taken off a line than it has');
    }
    const after = { ...line, gone: line.gone + units };
    return { id, units, amount: costOf(line) - costOf(after) };
  });
}

export interface Settled {
  /** Given back to the patient, from which lines. */
  readonly back: readonly { readonly id: string; readonly amount: bigint }[];
  /** Counted for another line from now on. */
  readonly moves: readonly {
    readonly from: string;
    readonly to: string;
    readonly amount: bigint;
  }[];
}
/**
 * Where the money goes that lines hold above what they still cost (criteria 18, 21). `lines`: after
 * the cut, in the invoice's order; `excess`: what the whole invoice holds above its due. It leaves the
 * last such line first; the rest goes to the lines with room, the first one first.
 */
export function settleLines(
  lines: readonly { readonly id: string; readonly cost: bigint; readonly held: bigint }[],
  excess: bigint,
): Settled {
  const over = lines.map((l) => ({ id: l.id, amount: l.held > l.cost ? l.held - l.cost : 0n }));
  const back: { id: string; amount: bigint }[] = [];
  let left = excess;
  for (const line of over.toReversed()) {
    const amount = least(line.amount, left);
    if (amount === 0n) continue;
    back.push({ id: line.id, amount });
    line.amount -= amount;
    left -= amount;
  }
  if (left > 0n) throw new RangeError('more given back than the lines hold above their cost');
  const moves: { from: string; to: string; amount: bigint }[] = [];
  const room = lines.map((l) => ({ id: l.id, amount: l.held < l.cost ? l.cost - l.held : 0n }));
  for (const from of over) {
    for (const to of room) {
      const amount = least(from.amount, to.amount);
      if (amount === 0n) continue;
      moves.push({ from: from.id, to: to.id, amount });
      from.amount -= amount;
      to.amount -= amount;
    }
    if (from.amount > 0n) throw new RangeError('money left that no line has room for');
  }
  return { back, moves };
}

export interface ScheduleRow {
  readonly id: string;
  readonly dueDate: string;
  readonly amount: bigint;
}
export interface CutSchedule {
  readonly downPayment: bigint;
  /** Those that stay, in order; the last of them may be smaller than it was. */
  readonly rows: readonly ScheduleRow[];
}
/** The schedule with `amount` less, taken from the last row back; dates stay (criterion 19). */
export function cutSchedule(
  downPayment: bigint,
  rows: readonly ScheduleRow[],
  amount: bigint,
): CutSchedule {
  let left = amount;
  const kept: ScheduleRow[] = [];
  for (const row of rows.toReversed()) {
    const off = least(row.amount, left);
    left -= off;
    if (off < row.amount) kept.unshift({ ...row, amount: row.amount - off });
  }
  return { downPayment: downPayment > left ? downPayment - left : 0n, rows: kept };
}

/** How far a schedule is from `total`: 0 when it adds up (criterion 12). */
export const scheduleGap = (
  total: bigint,
  downPayment: bigint,
  installments: readonly { readonly amount: bigint }[],
): bigint => total - downPayment - sum(installments, (i) => i.amount);

/** `count` dates a month apart from `first`; the 29th to the 31st fall on a shorter month's last day. */
export function monthlyDates(first: string, count: number): string[] {
  const [year = 0, month = 1, day = 1] = first.split('-').map(Number);
  return Array.from({ length: count }, (_, at) => {
    const last = new Date(Date.UTC(year, month + at, 0));
    last.setUTCDate(Math.min(day, last.getUTCDate()));
    return last.toISOString().slice(0, 10);
  });
}
/** `amount` in `count` parts, whole `unit`s, what is left over on the last one. */
export function equalParts(amount: bigint, count: number, unit: bigint): bigint[] {
  const each = (amount / BigInt(count) / unit) * unit;
  return Array.from({ length: count }, (_, at) =>
    at === count - 1 ? amount - each * BigInt(count - 1) : each,
  );
}

export interface AccountLine {
  /** What it costs now, its reductions off. */
  readonly cost: bigint;
  readonly held: bigint;
  readonly done: boolean;
}
export interface Account {
  readonly invoiced: bigint;
  readonly paid: bigint;
  readonly left: bigint;
  /** Paid for what is not done yet («مدفوع مقدمًا»). */
  readonly prepaid: bigint;
}
/** What the lines of a plan come to in one currency (criterion 16). */
export function accountOf(lines: readonly AccountLine[]): Account {
  const invoiced = sum(lines, (l) => l.cost);
  const paid = sum(lines, (l) => l.held);
  const prepaid = sum(lines, (l) => (l.done ? 0n : l.held));
  return { invoiced, paid, left: invoiced - paid, prepaid };
}
