// The clinic's price list of the drawings.
import type { Cur } from './model.ts';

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
