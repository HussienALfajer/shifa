// The teeth and treatments of «تم اليوم».
import type { Cur } from './model.ts';

export type TodayCase =
  | 'plan'
  | 'bare'
  | 'several'
  | 'unpriced'
  | 'count'
  | 'agreed'
  | 'count-agreed'
  | 'issued'
  | 'unaccepted'
  | 'offline'
  | 'no-prices'
  | 'consent'
  | 'refused'
  | 'withdrawn'
  | 'old'
  | 'consent-offline';
export interface Work {
  at: string;
  place: string;
  sign: string;
  plan?: string;
  price?: number;
  cur?: Cur;
  note?: string;
}
const CROWN: Work = {
  at: '46',
  place: 'الرحى الأولى السفلية اليمنى',
  sign: 'تاج زيركون',
  plan: 'في الخطة بسعر 108 دولار، قبله المريض',
  price: 108,
  cur: 'USD',
};
const FILL: Work = {
  at: '25',
  place: 'الضاحك الثاني العلوي الأيسر',
  sign: 'حشوة كومبوزيت، سطحان',
  note: 'ليست في خطة. سُجّلت في هذه الزيارة.',
};
const PULL: Work = {
  at: '18',
  place: 'الرحى الثالثة العلوية اليمنى',
  sign: 'قلع بسيط',
  plan: 'في الخطة بسعر 500 ل.ت، قبله المريض',
  price: 500,
  cur: 'TRY',
};
export const WORK: Readonly<Record<TodayCase, Work>> = {
  plan: CROWN,
  bare: FILL,
  several: { ...FILL, sign: 'تاج، ولم يُسجَّل نوعه' },
  unpriced: { ...FILL, at: '11', place: 'الثنية العلوية اليمنى', sign: 'وجه خزفي' },
  count: {
    at: '34 إلى 37',
    place: 'السفلي الأيسر',
    sign: 'جسر زيركون، 4 وحدات',
    plan: 'في الخطة: 3 وحدات × 120 دولار، قبلها المريض',
    price: 480,
    cur: 'USD',
  },
  'count-agreed': {
    at: '34 إلى 37',
    place: 'السفلي الأيسر',
    sign: 'جسر زيركون، 4 وحدات',
    plan: 'محسوب منه 3 وحدات في اتفاق التقسيط، الفاتورة 000412',
    price: 120,
    cur: 'USD',
  },
  issued: CROWN,
  agreed: { ...CROWN, plan: 'محسوب في اتفاق التقسيط، الفاتورة 000412' },
  unaccepted: { ...CROWN, plan: 'في خطة معروضة بسعر 108 دولار، لم يردّ المريض بعد' },
  offline: CROWN,
  'no-prices': { ...CROWN, plan: 'في الخطة، قبله المريض' },
  consent: PULL,
  refused: PULL,
  withdrawn: PULL,
  old: PULL,
  'consent-offline': PULL,
};
export const ASKS: Partial<Record<TodayCase, readonly [string, string]>> = {
  consent: ['لا موافقة موقّعة على قلع السن 18', 'توقيعها قبل القلع يحمي المريض ويحميك.'],
  refused: [
    'رفض المريض الموافقة على قلع السن 18',
    'سُجّل رفضه اليوم 10:05: «أريد أن أفكر». تأكد منه قبل أن تتابع.',
  ],
  withdrawn: [
    'سحب المريض موافقته على قلع السن 18',
    'وقّعها في 02/01/2027، وسحبها في 10/01/2027. تأكد منه قبل أن تتابع.',
  ],
  old: [
    'الموافقة على قلع السن 18 قديمة',
    'وُقّعت قبل أكثر من 6 أشهر، في 03/06/2026. الأفضل أن يوقّع من جديد.',
  ],
  'consent-offline': [
    'لا موافقة على قلع السن 18 في هذا الجهاز',
    'لا اتصال الآن، فقد تكون موقّعة على جهاز آخر. التوقيع على الشاشة يحتاج اتصالًا.',
  ],
};
/** What is kept with a treatment done without a valid consent: what happened, in its own words. */
export const KEPT: Partial<Record<TodayCase, string>> = {
  consent: 'أُنجز دون موافقة',
  refused: 'أُنجز رغم رفض المريض',
  withdrawn: 'أُنجز بعد سحب الموافقة',
  old: 'أُنجز بموافقة قديمة',
  'consent-offline': 'أُنجز دون موافقة على هذا الجهاز',
};
/** What stands on the treatment before it is done. */
export const STANDS: Partial<Record<TodayCase, string>> = {
  refused: 'رفض المريض الموافقة',
  withdrawn: 'سُحبت الموافقة',
  old: 'موافقة قديمة',
};
