// The words of PrescriptionLine in both directions (slice A-08-06).
import type { Direction } from '../providers/direction-provider.tsx';

export interface LineWords {
  list: string;
  quantity: string;
  note: string;
  edit: (name: string) => string;
  remove: (name: string) => string;
  up: (name: string) => string;
  down: (name: string) => string;
  reasons: string;
  choose: string;
  reason: string;
  reasonHint: (max: number) => string;
  removeDrug: string;
  goOn: string;
  acknowledged: (title: string) => string;
  because: string;
  notPrinted: string;
  reconsider: string;
  keep: string;
}

export const WORDS: Record<Direction, LineWords> = {
  rtl: {
    list: 'أدوية الوصفة',
    quantity: 'العدد:',
    note: 'ملاحظة:',
    edit: (name) => `عدّل ${name}`,
    remove: (name) => `احذف ${name}`,
    up: (name) => `ارفع ${name}`,
    down: (name) => `أنزل ${name}`,
    reasons: 'أسباب جاهزة للمتابعة',
    choose: 'للمتابعة اختر السبب أو اكتبه:',
    reason: 'سبب المتابعة',
    reasonHint: (max) => `يُحفظ مع الوصفة ولا يُطبع. حتى ${String(max)} حرف.`,
    removeDrug: 'احذف الدواء',
    goOn: 'أقرّ وأكمل',
    acknowledged: (title) => `أُقِرَّ بالتنبيه: ${title}`,
    because: 'السبب:',
    notPrinted: 'لا يُطبع على الوصفة',
    reconsider: 'غيّر القرار',
    keep: 'أبقِ القرار',
  },
  ltr: {
    list: 'Drugs of the prescription',
    quantity: 'Quantity:',
    note: 'Note:',
    edit: (name) => `Edit ${name}`,
    remove: (name) => `Remove ${name}`,
    up: (name) => `Move ${name} up`,
    down: (name) => `Move ${name} down`,
    reasons: 'Ready reasons for going on',
    choose: 'To go on, pick a reason or write it:',
    reason: 'Reason for going on',
    reasonHint: (max) =>
      `Kept with the prescription, never printed. Up to ${String(max)} characters.`,
    removeDrug: 'Remove the drug',
    goOn: 'Acknowledge and go on',
    acknowledged: (title) => `Alert acknowledged: ${title}`,
    because: 'Reason:',
    notPrinted: 'not printed on the prescription',
    reconsider: 'Change the decision',
    keep: 'Keep the decision',
  },
};
