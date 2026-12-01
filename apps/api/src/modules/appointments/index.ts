// Public surface of the appointments module: other code imports from here, never from its files.

export {
  type AppointmentRow,
  cardsOf,
  findAppointment,
  takeNumber,
} from './appointment-store.ts';
export { AppointmentsModule } from './appointments.module.ts';
export { assertCalendar, type BookingReach, bookingReach } from './booking-access.ts';
export { QUEUE_ACTIONS, type QueueAction, queueRefusal, queueTarget } from './lifecycle.ts';
export { lockAppointment } from './lifecycle-store.ts';
export {
  aheadByAppointment,
  deviceLabels,
  entriesByAppointment,
  noShowCounts,
  occurrenceOfAppointment,
  type QueueEntryRow,
  type QueueOccurrenceRow,
  type ShiftOccurrence,
} from './queue-facts.ts';
export {
  type DayRuleInput,
  dayRefusal,
  isLate,
  lateMinutes,
  noShowDueAt,
  type Waiting,
  waitingOrder,
} from './queue-rules.ts';
export { type QueueActor, type QueueStatusChange, writeQueueStatus } from './queue-write.ts';
