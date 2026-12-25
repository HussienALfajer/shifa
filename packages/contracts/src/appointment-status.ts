// An appointment's status and source (spec A-04 criteria 15, 33; spec A-05 criterion 2), in their
// own file so the error envelope can name a status (409 `invalid_transition`) without importing
// the appointment shapes. Re-exported from appointments.ts.
import { z } from 'zod';

/**
 * «هاتف», «حضوري», «مراجع بدون موعد» (A-04 criterion 33, A-05 criterion 1), and booked by the patient
 * on the site or in the app (A-11a criterion 23).
 */
export const AppointmentSource = z
  .enum(['phone', 'in_person', 'walk_in', 'web', 'app'])
  .meta({ id: 'AppointmentSource' });
export type AppointmentSource = z.infer<typeof AppointmentSource>;

/** Where something the patient did online came from. */
export const OnlineSource = z.enum(['web', 'app']).meta({ id: 'OnlineSource' });
export type OnlineSource = z.infer<typeof OnlineSource>;

/**
 * An online booking that waits for the clinic (A-11a criterion 22): it holds its time, and is neither
 * confirmed, reminded of nor checked in until it is accepted. `moveOf`: the appointment that keeps its
 * own time until this asked one is accepted; null of a new booking.
 */
export const WaitingApproval = z
  .object({ decideBy: z.iso.datetime(), moveOf: z.uuid().nullable() })
  .meta({ id: 'WaitingApproval' });
export type WaitingApproval = z.infer<typeof WaitingApproval>;

/** Why the clinic declined a request, as the patient reads it (A-11a criterion 39). */
export const DeclineReason = z
  .enum(['doctor_unavailable', 'other_doctor', 'call_us', 'day_full'])
  .meta({ id: 'DeclineReason' });
export type DeclineReason = z.infer<typeof DeclineReason>;

/**
 * «محجوز», «مؤكد», «ملغى» (A-04 criterion 15) and the day's states (A-05 criterion 2): «في
 * الانتظار», «في الغرفة», «انتهى», «لم يحضر».
 */
export const AppointmentStatus = z
  .enum(['booked', 'confirmed', 'waiting', 'in_room', 'done', 'no_show', 'cancelled'])
  .meta({ id: 'AppointmentStatus' });
export type AppointmentStatus = z.infer<typeof AppointmentStatus>;

/** What the patient answered and a person must decide (A-09 criterion 17); a mark on the row. */
export const AppointmentReply = z
  .enum(['cancel_requested', 'unclear'])
  .meta({ id: 'AppointmentReply' });
export type AppointmentReply = z.infer<typeof AppointmentReply>;

/**
 * How the appointment was confirmed: a member's word with its channel (A-04 criterion 35), or
 * `patient`, who answered «تأكيد» to a reminder (A-09-04).
 */
export const ConfirmedVia = z
  .enum(['phone', 'whatsapp', 'in_person', 'patient'])
  .meta({ id: 'ConfirmedVia' });
export type ConfirmedVia = z.infer<typeof ConfirmedVia>;
