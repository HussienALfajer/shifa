// Starter sets of appointment types per specialty (improvement 32; slice A-04-02): offered once,
// to a clinic with no type yet. The names become the clinic's own rows, renamed or archived like
// any type. Durations, buffers and colours follow the drawings (`A04Types`).
import type { BookingColour, StarterSet } from '@shifa/contracts';

export interface StarterType {
  name: string;
  durationMinutes: number;
  bufferMinutes: number;
  colour: BookingColour;
}

export const STARTER_TYPES: Readonly<Record<StarterSet, readonly StarterType[]>> = {
  general: [
    { name: 'استشارة جديدة', durationMinutes: 20, bufferMinutes: 5, colour: 'teal' },
    { name: 'مراجعة', durationMinutes: 10, bufferMinutes: 0, colour: 'blue' },
    { name: 'إجراء صغير', durationMinutes: 30, bufferMinutes: 10, colour: 'amber' },
    { name: 'تخطيط قلب', durationMinutes: 15, bufferMinutes: 5, colour: 'plum' },
  ],
  dental: [
    { name: 'فحص وتنظيف', durationMinutes: 30, bufferMinutes: 10, colour: 'teal' },
    { name: 'حشوة', durationMinutes: 45, bufferMinutes: 10, colour: 'blue' },
    { name: 'معالجة عصب', durationMinutes: 60, bufferMinutes: 15, colour: 'indigo' },
    { name: 'قلع', durationMinutes: 30, bufferMinutes: 10, colour: 'rose' },
    { name: 'مراجعة', durationMinutes: 15, bufferMinutes: 5, colour: 'slate' },
  ],
  orthopedics: [
    { name: 'استشارة جديدة', durationMinutes: 20, bufferMinutes: 5, colour: 'teal' },
    { name: 'مراجعة', durationMinutes: 15, bufferMinutes: 0, colour: 'blue' },
    { name: 'تبديل جبيرة', durationMinutes: 20, bufferMinutes: 5, colour: 'amber' },
    { name: 'حقن مفصل', durationMinutes: 15, bufferMinutes: 5, colour: 'plum' },
    { name: 'فك قطب', durationMinutes: 10, bufferMinutes: 0, colour: 'olive' },
  ],
};
