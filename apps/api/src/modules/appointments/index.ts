// Public surface of the appointments module: other code imports from here, never from its files.

export {
  type AppointmentRow,
  appointmentInRoom,
  appointmentsInRoom,
  cardsOf,
  findAppointment,
  insertAppointment,
  lastNumbers,
  type NewAppointment,
  occurrenceKey,
  takeNumber,
} from './appointment-store.ts';
export { AppointmentsModule } from './appointments.module.ts';
export { assertCalendar, type BookingReach, bookingReach, clinicRoles } from './booking-access.ts';
export { isIdTaken, isMergedChart, withDeadlockRetry } from './db-errors.ts';
export { FOLLOW_UP_PORT, type FollowUpPort } from './follow-up-port.ts';
export { expectedAt } from './free-time.ts';
export {
  type FreeTimeContext,
  type FreeTimeFacts,
  freeTimeContext,
  freeTimeFacts,
  openQueue,
} from './free-time-facts.ts';
export { QUEUE_ACTIONS, type QueueAction, queueRefusal, queueTarget } from './lifecycle.ts';
export { lastEventOf, lockAppointment, namesByMember, namesByUser } from './lifecycle-store.ts';
export { patientMarks } from './patient-answers.ts';
export {
  type DoneVisit,
  delaysByQueue,
  type ExpectedInput,
  expectedByAppointment,
  expectedTimes,
  paceMinutes,
  pacesByMember,
  visitMinutes,
} from './queue-expected.ts';
export {
  aheadByAppointment,
  deviceLabels,
  entriesByAppointment,
  frozenRule,
  noShowCounts,
  type OccurrenceItem,
  occurrenceItems,
  occurrenceOfAppointment,
  occurrencesById,
  type QueueEntryRow,
  type QueueOccurrenceRow,
  queueItemOf,
  type ShiftOccurrence,
} from './queue-facts.ts';
export {
  arrivalPlace,
  DEFAULT_RULE,
  NIL_ANCHOR,
  type Ordered,
  orderQueue,
  type QueueItem,
  ruleAt,
  ruleFor,
  type SavedRule,
  type WalkInRule,
} from './queue-order.ts';
export {
  type DayRuleInput,
  dayRefusal,
  isLate,
  lateMinutes,
  noShowDueAt,
  type Waiting,
  waitingOrder,
} from './queue-rules.ts';
export {
  type QueueActor,
  type QueueStatusChange,
  writeQueueNote,
  writeQueueStatus,
} from './queue-write.ts';
export { TODAY_CHANGES_PORT, type TodayChangesPort } from './today-port.ts';
