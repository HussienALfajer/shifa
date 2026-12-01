// An appointment's status and source (spec A-04 criteria 15, 33; spec A-05 criterion 2), in their
// own file so the error envelope can name a status (409 `invalid_transition`) without importing
// the appointment shapes. Re-exported from appointments.ts.
import { z } from 'zod';

/** «هاتف», «حضوري», «مراجع بدون موعد» (A-04 criterion 33, A-05 criterion 1); A-11 adds others. */
export const AppointmentSource = z
  .enum(['phone', 'in_person', 'walk_in'])
  .meta({ id: 'AppointmentSource' });
export type AppointmentSource = z.infer<typeof AppointmentSource>;

/**
 * «محجوز», «مؤكد», «ملغى» (A-04 criterion 15) and the day's states (A-05 criterion 2): «في
 * الانتظار», «في الغرفة», «انتهى», «لم يحضر».
 */
export const AppointmentStatus = z
  .enum(['booked', 'confirmed', 'waiting', 'in_room', 'done', 'no_show', 'cancelled'])
  .meta({ id: 'AppointmentStatus' });
export type AppointmentStatus = z.infer<typeof AppointmentStatus>;
