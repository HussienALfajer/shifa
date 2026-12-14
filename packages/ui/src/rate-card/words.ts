// The words of RateCard in Arabic and English (A-06-01, sheet A06SheetRateCard).
import type { RateCardState } from './types.ts';

export interface RateCardWords {
  title: string;
  base: (name: string) => string;
  per: (unit: string) => string;
  stripPer: (unit: string) => string;
  receive: string;
  give: string;
  same: string;
  branchRate: string;
  clinicRate: string;
  convert: string;
  amount: string;
  currency: string;
  details: string;
  manage: string;
  enterToday: string;
  state: Record<RateCardState, string>;
}

export const RATE_WORDS: Record<'rtl' | 'ltr', RateCardWords> = {
  rtl: {
    title: 'أسعار اليوم',
    base: (n) => `العملة الأساسية: ${n}`,
    per: (u) => `لكل ${u}`,
    stripPer: (u) => `لكل ${u}:`,
    receive: 'نقبض بـ',
    give: 'نعطي الباقي بـ',
    same: 'سعر واحد للقبض وللباقي',
    branchRate: 'سعر الفرع',
    clinicRate: 'سعر العيادة',
    convert: 'تحويل سريع',
    amount: 'المبلغ',
    currency: 'العملة',
    details: 'التفاصيل',
    manage: 'تعديل الأسعار',
    enterToday: 'أدخل سعر اليوم',
    state: { fresh: 'محدّثة', stale: 'السعر قديم', none: 'لا سعر اليوم', offline: 'دون اتصال' },
  },
  ltr: {
    title: "Today's rates",
    base: (n) => `Base currency: ${n}`,
    per: (u) => `per ${u}`,
    stripPer: (u) => `per ${u}:`,
    receive: 'We receive at',
    give: 'We give change at',
    same: 'One rate to receive and give',
    branchRate: 'Branch rate',
    clinicRate: 'Clinic rate',
    convert: 'Quick convert',
    amount: 'Amount',
    currency: 'Currency',
    details: 'Details',
    manage: 'Edit rates',
    enterToday: "Enter today's rate",
    state: { fresh: 'Up to date', stale: 'Rate is old', none: 'No rate today', offline: 'Offline' },
  },
};
