// The invented plans of B-02's drawings. Amounts are whole units of their currency; the product
// keeps minor units and never adds two currencies.
export type Cur = 'USD' | 'TRY' | 'SYP';
export const SIGN: Readonly<Record<Cur, string>> = { USD: 'دولار', TRY: 'ل.ت', SYP: 'ل.س' };
export const money = (n: number, cur: Cur) =>
  `${n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} ${SIGN[cur]}`;

/** A document's number reads left to right inside Arabic. */
export const numbered = (n: string) => `\u2066${n.replace('-', '\u2011')}\u2069`;

export type ItemState =
  | 'draft'
  | 'offered'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'done'
  | 'cancelled'
  | 'impossible';

export interface Item {
  id: string;
  name: string;
  /** What the patient reads. */
  plain: string;
  /** Where: «16», «14 إلى 16», «الفم كله». */
  at: string;
  place: string;
  count: number;
  unit?: string;
  price: number;
  cur: Cur;
  phase: number;
  state: ItemState;
  /** Choices for the same place: one of them is taken. */
  choice?: string;
  recommended?: boolean;
  /** Percent. */
  off?: number;
  /** An amount: its own discount, or its part of the total's. */
  less?: number;
  fromChart: boolean;
  minutes: number;
  booked?: string;
  doneOn?: string;
  /** Charged already, in an agreement or on its day. */
  charged?: boolean;
  /** Which consent it needs. */
  consent?: 'signed' | 'missing';
}
export const full = (i: Item) => i.price * i.count;
export const net = (i: Item) => full(i) - (full(i) * (i.off ?? 0)) / 100 - (i.less ?? 0);
const GONE: readonly ItemState[] = ['cancelled', 'impossible', 'declined'];
const YES: readonly ItemState[] = ['accepted', 'done'];
const round = (n: number) => Math.round(n * 100) / 100;

/** What counts in the totals: of several choices the taken one, or the recommended until then. */
export function counted(items: readonly Item[]): readonly Item[] {
  return items.filter((i) => {
    if (GONE.includes(i.state)) return false;
    if (!i.choice) return true;
    const group = items.filter((o) => o.choice === i.choice && !GONE.includes(o.state));
    const one =
      group.find((o) => YES.includes(o.state)) ?? group.find((o) => o.recommended) ?? group[0];
    return one === i;
  });
}
export const taken = (items: readonly Item[]) => items.filter((i) => YES.includes(i.state));
/** What waits for the patient, or for the offer. */
export const waiting = (items: readonly Item[]) =>
  counted(items).filter((i) => !YES.includes(i.state));

export type Totals = readonly { cur: Cur; sum: number; before: number }[];
export type Extra = Partial<Record<Cur, number>>;
export function totals(items: readonly Item[], extra: Extra = {}): Totals {
  return (['USD', 'TRY', 'SYP'] as const).flatMap((cur) => {
    const of = items.filter((i) => i.cur === cur);
    if (of.length === 0) return [];
    return [
      {
        cur,
        sum: round(of.reduce((n, i) => n + net(i), 0) - (extra[cur] ?? 0)),
        before: of.reduce((n, i) => n + full(i), 0),
      },
    ];
  });
}
/** A discount on a total, shared over its treatments; the last one takes what rounding leaves. */
export function spread(items: readonly Item[], extra: Extra): readonly Item[] {
  const open = waiting(items);
  const share = new Map<string, number>();
  for (const cur of ['USD', 'TRY', 'SYP'] as const) {
    const of = open.filter((i) => i.cur === cur);
    const sum = of.reduce((n, i) => n + net(i), 0);
    let left = extra[cur] ?? 0;
    of.forEach((i, at) => {
      const part = at === of.length - 1 ? left : round((net(i) / sum) * (extra[cur] ?? 0));
      left = round(left - part);
      if (part > 0) share.set(i.id, part);
    });
  }
  return items.map((i) => {
    const part = share.get(i.id);
    return part ? { ...i, less: round((i.less ?? 0) + part) } : i;
  });
}
export const DOCTOR = 'د. سمر العلي';
export const PHASES = [
  'المرحلة الأولى: العاجل',
  'المرحلة الثانية: تركيب الأسنان',
  'المرحلة الثالثة',
];

const base = { count: 1, state: 'draft', fromChart: true, minutes: 45 } as const;
export const ITEMS: readonly Item[] = [
  {
    ...base,
    id: 'root',
    name: 'معالجة لبّية لرحى',
    plain: 'سحب عصب',
    at: '46',
    place: 'الرحى الأولى السفلية اليمنى',
    price: 60,
    cur: 'USD',
    phase: 0,
    minutes: 90,
    consent: 'missing',
  },
  {
    ...base,
    id: 'fill',
    name: 'حشوة ضوئية، سطحان',
    plain: 'حشوة بيضاء',
    at: '15',
    place: 'الضاحك الثاني العلوي الأيمن',
    price: 900,
    cur: 'TRY',
    phase: 0,
  },
  {
    ...base,
    id: 'clean',
    name: 'تنظيف وتقليح',
    plain: 'تنظيف الأسنان',
    at: 'الفم كله',
    place: '',
    price: 700,
    cur: 'TRY',
    phase: 0,
    fromChart: false,
    minutes: 30,
  },
  {
    ...base,
    id: 'crown',
    name: 'تاج زيركون',
    plain: 'تاج أبيض يغطي السن',
    at: '46',
    place: 'الرحى الأولى السفلية اليمنى',
    price: 120,
    cur: 'USD',
    phase: 1,
    minutes: 60,
  },
  {
    ...base,
    id: 'implant',
    name: 'زرعة مع تاجها',
    plain: 'سن مزروع في العظم وفوقه تاج',
    at: '36',
    place: 'الرحى الأولى السفلية اليسرى',
    price: 450,
    cur: 'USD',
    phase: 1,
    choice: 'gap36',
    recommended: true,
    minutes: 90,
    consent: 'missing',
  },
  {
    ...base,
    id: 'bridge',
    name: 'جسر زيركون',
    plain: 'جسر يستند إلى السنين المجاورين',
    at: '35 إلى 37',
    place: 'السفلي الأيسر',
    count: 3,
    unit: 'وحدات',
    price: 120,
    cur: 'USD',
    phase: 1,
    choice: 'gap36',
    minutes: 60,
  },
];
const change = (over: Readonly<Record<string, Partial<Item>>>, all: Partial<Item>) =>
  ITEMS.map((i) => ({ ...i, ...all, ...over[i.id] }));

export type PlanState =
  | 'draft'
  | 'offered'
  | 'accepted'
  | 'part'
  | 'declined'
  | 'expired'
  | 'completed'
  | 'stopped';
export interface Plan {
  name?: string;
  state: PlanState;
  items: readonly Item[];
  number?: string;
  until?: string;
  answered?: string;
  extra?: Extra;
  sent?: 'sent' | 'opened' | 'kept' | 'answered' | 'newer' | 'withdrawn';
}
const offer = { number: numbered('2026-000318'), until: '28/01/2027' };
export const PLANS: Readonly<Record<string, Plan>> = {
  draft: { state: 'draft', items: change({ crown: { off: 10 } }, {}) },
  offered: {
    state: 'offered',
    ...offer,
    items: change({ crown: { off: 10 } }, { state: 'offered' }),
  },
  accepted: {
    state: 'accepted',
    ...offer,
    sent: 'answered',
    answered: 'قبلها المريض من التطبيق، 29/12/2026 الساعة 18:40',
    items: change({ crown: { off: 10 }, bridge: { state: 'declined' } }, { state: 'accepted' }),
  },
  part: {
    state: 'part',
    ...offer,
    sent: 'opened',
    answered: 'سجّلت القبول لين (الاستقبال)، بتوقيع المريض، 02/01/2027 الساعة 11:20',
    items: change(
      {
        root: { state: 'done', doneOn: '05/01/2027', charged: true, consent: 'signed' },
        fill: { state: 'done', doneOn: '05/01/2027', charged: true },
        clean: { state: 'declined' },
        crown: { off: 10, booked: '12/01/2027 الساعة 10:30' },
        implant: { state: 'offered' },
        bridge: { state: 'offered' },
      },
      { state: 'accepted' },
    ),
  },
  expired: {
    state: 'expired',
    number: numbered('2026-000204'),
    until: '10/12/2026',
    items: change({ crown: { off: 10 } }, { state: 'expired' }),
  },
  impossible: {
    state: 'accepted',
    ...offer,
    answered: 'سجّلت القبول لين (الاستقبال)، شفهيًا، 02/01/2027 الساعة 11:20',
    items: change(
      {
        root: { state: 'impossible', charged: true },
        crown: { state: 'impossible' },
        bridge: { state: 'declined' },
      },
      { state: 'accepted' },
    ),
  },
  declined: {
    state: 'declined',
    ...offer,
    answered: 'سجّلت الرفض لين (الاستقبال)، 02/01/2027 الساعة 11:20',
    items: change({ crown: { off: 10 } }, { state: 'declined' }),
  },
  completed: {
    state: 'completed',
    ...offer,
    answered: 'سجّلت القبول لين (الاستقبال)، بتوقيع المريض، 02/01/2027 الساعة 11:20',
    items: change(
      { crown: { off: 10 }, bridge: { state: 'declined' } },
      { state: 'done', doneOn: '14/03/2027', charged: true, consent: 'signed' },
    ),
  },
  conflict: { state: 'draft', items: change({ implant: { off: 5 } }, {}) },
  stopped: {
    state: 'stopped',
    ...offer,
    answered: 'أوقفها حسام (المحاسب)، 20/01/2027: سافر المريض',
    items: change(
      {
        root: { state: 'done', doneOn: '05/01/2027', charged: true },
        fill: { state: 'done', doneOn: '05/01/2027', charged: true },
        crown: { off: 10 },
      },
      { state: 'cancelled' },
    ),
  },
};

/** What the plan is, from its treatments: the first line of the spec's table that fits. */
export function stateOf(items: readonly Item[], was: PlanState): PlanState {
  if (was === 'stopped') return was;
  const has = (s: ItemState) => items.some((i) => i.state === s);
  /** A choice is refused only when none of its group was taken. */
  const missed = items.some(
    (i) =>
      ['declined', 'offered', 'expired'].includes(i.state) &&
      !(i.choice && taken(items).some((o) => o.choice === i.choice)),
  );
  if (has('accepted')) return missed ? 'part' : 'accepted';
  if (has('offered')) return 'offered';
  if (has('done')) return 'completed';
  if (has('draft')) return 'draft';
  return has('expired') ? 'expired' : 'declined';
}

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'outline';
export const PLAN_WORD: Readonly<Record<PlanState, readonly [string, Tone]>> = {
  draft: ['مسودة', 'neutral'],
  offered: ['معروضة', 'info'],
  accepted: ['مقبولة', 'success'],
  part: ['مقبولة جزئيًا', 'success'],
  declined: ['مرفوضة', 'neutral'],
  expired: ['انتهى العرض', 'warning'],
  completed: ['مكتملة', 'success'],
  stopped: ['متوقفة', 'neutral'],
};
export const ITEM_WORD: Readonly<Record<ItemState, readonly [string, Tone]>> = {
  draft: ['', 'neutral'],
  offered: ['ينتظر المريض', 'info'],
  accepted: ['مقبول', 'success'],
  declined: ['مرفوض', 'neutral'],
  expired: ['انتهى عرضه', 'warning'],
  done: ['أُنجز', 'success'],
  cancelled: ['أُلغي', 'neutral'],
  impossible: ['لم يعد ممكنًا', 'danger'],
};

/** The clinic's list, as Shifa ships it: no prices. */
export interface Treatment {
  id: string;
  name: string;
  group: string;
  sign: string;
  per: string;
  minutes: number;
  consent: string;
  lab: boolean;
  price?: number;
  cur?: Cur;
  off?: boolean;
}
const t = (
  id: string,
  name: string,
  group: string,
  sign: string,
  per: string,
  minutes: number,
  consent = '',
  lab = false,
): Treatment => ({ id, name, group, sign, per, minutes, consent, lab });
export const READY: readonly Treatment[] = [
  {
    ...t('f1', 'حشوة ضوئية، سطح واحد', 'ترميم', 'حشوة · كومبوزيت', 'السن', 30),
    price: 600,
    cur: 'TRY',
  },
  {
    ...t('f2', 'حشوة ضوئية، سطحان', 'ترميم', 'حشوة · كومبوزيت', 'السن', 45),
    price: 900,
    cur: 'TRY',
  },
  {
    ...t('r1', 'معالجة لبّية لسن أمامي', 'لبّية', 'معالجة لبّية', 'السن', 60, 'سحب عصب'),
    price: 40,
    cur: 'USD',
  },
  {
    ...t('r3', 'معالجة لبّية لرحى', 'لبّية', 'معالجة لبّية', 'السن', 90, 'سحب عصب'),
    price: 60,
    cur: 'USD',
  },
  {
    ...t('c1', 'تاج زيركون', 'تعويض', 'تاج · زيركون', 'الوحدة', 60, '', true),
    price: 120,
    cur: 'USD',
  },
  {
    ...t('c2', 'تاج خزف على معدن', 'تعويض', 'تاج · خزف على معدن', 'الوحدة', 60, '', true),
    price: 70,
    cur: 'USD',
  },
  {
    ...t('b1', 'جسر زيركون', 'تعويض', 'جسر · زيركون', 'الوحدة', 60, '', true),
    price: 120,
    cur: 'USD',
  },
  { ...t('x1', 'قلع بسيط', 'جراحة', 'قلع', 'السن', 30, 'قلع'), price: 500, cur: 'TRY' },
  { ...t('i1', 'زرعة مع تاجها', 'زرع', 'زرعة', 'السن', 90, 'زرع', true), price: 450, cur: 'USD' },
  { ...t('s1', 'تنظيف وتقليح', 'وقاية', 'تقليح', 'الفم', 30), price: 700, cur: 'TRY' },
  {
    ...t('w1', 'تبييض في العيادة', 'تجميل', 'لا علامة على المخطط', 'الفم', 60, 'تبييض'),
    price: 80,
    cur: 'USD',
    off: true,
  },
];
const RATE: Readonly<Record<Cur, number>> = { USD: 145.25, TRY: 145.25 / 42.5, SYP: 1 };
/** Today's worth of a sum in another currency, to look at only. */
export const worth = (n: number, from: Cur, to: Cur) =>
  money(Math.round((n * RATE[from]) / RATE[to]), to);

export const TO_PICK: readonly Treatment[] = [
  t('x2', 'قلع جراحي', 'جراحة', 'قلع', 'السن', 60, 'قلع'),
  t('x3', 'قلع رحى ثالثة منطمرة', 'جراحة', 'قلع', 'السن', 90, 'قلع'),
  t('v1', 'وجه خزفي', 'تجميل', 'وجه', 'السن', 60, '', true),
  t('p1', 'قلب ووتد', 'ترميم', 'قلب ووتد', 'السن', 45),
  t('k1', 'بتر لب لسن لبني', 'أطفال', 'بتر لب', 'السن', 45),
  t('k2', 'تاج معدني لسن لبني', 'أطفال', 'تاج معدني', 'السن', 45),
  t('k3', 'سد وهاد', 'وقاية', 'سد وهاد', 'السن', 20),
  t('o1', 'تقويم ثابت', 'تقويم', 'لا علامة على المخطط', 'الفم', 60, 'تقويم'),
];
