// The words of SlotPicker in Arabic and English (A-04-01, sheet A04SheetSlotPicker).
import type { SlotPickerSlotState } from './slot-picker.tsx';

export interface SlotPickerWords {
  label: string;
  queueLabel: string;
  loading: string;
  next: string;
  full: string;
  /** What a screen reader hears for a time in each state. */
  slotName: (time: string, state: SlotPickerSlotState) => string;
}

export const SLOT_WORDS: Record<'rtl' | 'ltr', SlotPickerWords> = {
  rtl: {
    label: 'الأوقات المتاحة',
    queueLabel: 'أدوار هذا اليوم',
    loading: 'جارٍ حساب الأوقات المتاحة',
    next: 'الرقم التالي',
    full: 'ممتلئ',
    slotName: (time, state) =>
      state === 'taken'
        ? `${time}، محجوز: حجز إضافي`
        : state === 'gone'
          ? `${time}، حُجز للتو`
          : time,
  },
  ltr: {
    label: 'Free times',
    queueLabel: 'Queue shifts',
    loading: 'Working out the free times',
    next: 'Next number',
    full: 'Full',
    slotName: (time, state) =>
      state === 'taken'
        ? `${time}, booked: extra booking`
        : state === 'gone'
          ? `${time}, just taken`
          : time,
  },
};
