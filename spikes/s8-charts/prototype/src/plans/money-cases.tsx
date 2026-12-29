// The second group of B-02's drawings: money.
import { Account } from './account.tsx';
import { Agreement } from './agreement.tsx';
import type { Case } from './frame.tsx';
import { Review } from './review.tsx';
import { Stop } from './stop.tsx';
import { Today } from './today.tsx';

export const MONEY: readonly Case[] = [
  { id: 'today', name: 'تم اليوم: علاج من الخطة', draw: () => <Today id="plan" /> },
  { id: 'today-bare', name: 'تم اليوم: دون خطة', draw: () => <Today id="bare" first="ask" /> },
  {
    id: 'today-several',
    name: 'تم اليوم: عدة علاجات تناسبه',
    draw: () => <Today id="several" first="ask" />,
  },
  { id: 'today-unpriced', name: 'تم اليوم: لا سعر له', draw: () => <Today id="unpriced" /> },
  { id: 'today-count', name: 'تم اليوم: وحدة زائدة', draw: () => <Today id="count" first="ask" /> },
  { id: 'today-agreed', name: 'تم اليوم: محسوب بالتقسيط', draw: () => <Today id="agreed" /> },
  {
    id: 'today-count-agreed',
    name: 'تم اليوم: وحدة زائدة على التقسيط',
    draw: () => <Today id="count-agreed" first="ask" />,
  },
  { id: 'today-issued', name: 'تراجع بعد صدور الفاتورة', draw: () => <Today id="issued" /> },
  {
    id: 'today-unaccepted',
    name: 'تم اليوم: لم يقبله المريض',
    draw: () => <Today id="unaccepted" />,
  },
  { id: 'today-offline', name: 'تم اليوم: دون اتصال', draw: () => <Today id="offline" /> },
  {
    id: 'today-assistant',
    name: 'تم اليوم: من لا يرى الأسعار',
    draw: () => <Today id="no-prices" />,
  },
  { id: 'agree', name: 'اتفاق تقسيط بعملتين', draw: () => <Agreement id="two" /> },
  { id: 'agree-one', name: 'اتفاق تقسيط بعملة واحدة', draw: () => <Agreement id="one" /> },
  { id: 'agree-gap', name: 'أقساط لا تساوي المجموع', draw: () => <Agreement id="gap" /> },
  { id: 'agree-done', name: 'تم الاتفاق', draw: () => <Agreement id="done" /> },
  { id: 'account', name: 'حساب الخطة', draw: () => <Account id="usual" /> },
  { id: 'account-late', name: 'حساب الخطة: قسط متأخر', draw: () => <Account id="late" /> },
  { id: 'account-none', name: 'حساب الخطة: لا فاتورة بعد', draw: () => <Account id="empty" /> },
  { id: 'stop', name: 'إيقاف خطة دفع منها أكثر', draw: () => <Stop id="plan" /> },
  { id: 'stop-one', name: 'إخراج علاج واحد', draw: () => <Stop id="one" /> },
  { id: 'stop-mixed', name: 'إيقاف: بعضها لم يُحسب', draw: () => <Stop id="mixed" /> },
  { id: 'stop-no-refund', name: 'إيقاف: لا يحق له الرد', draw: () => <Stop id="no-refund" /> },
  { id: 'stop-light', name: 'إيقاف خطة لم تُحسب', draw: () => <Stop id="light" /> },
  { id: 'stop-clash', name: 'دُفع وأنت توقفها', draw: () => <Stop id="clash" /> },
  { id: 'stop-denied', name: 'لا يحق له إيقافها', draw: () => <Stop id="denied" /> },
  { id: 'stop-done', name: 'توقفت: الفاتورة بعدها', draw: () => <Stop id="done" /> },
  { id: 'review', name: 'حسابات تحتاج مراجعة', draw: () => <Review id="usual" /> },
  { id: 'review-desk', name: 'المراجعة عند الاستقبال', draw: () => <Review id="limited" /> },
  { id: 'review-none', name: 'لا شيء يحتاج مراجعة', draw: () => <Review id="empty" /> },
];
