// Public surface of the appointments module: other code imports from here, never from its files.

export { absences, LOOK_BACK_MS } from './absence.ts';
export {
  type AppointmentRow,
  activeByOccurrence,
  appointmentsOf,
  cardsOf,
  findAppointment,
  insertAppointment,
  lastNumbers,
  type NewAppointment,
  occurrenceKey,
  takeNumber,
} from './appointment-store.ts';
export { AppointmentsModule } from './appointments.module.ts';
export { isWaiting, notAnAskedMove, standing, waitingApproval } from './approval.ts';
export { endAskedMove, lockAskedMove } from './asked-move.ts';
export {
  assertCalendar,
  type BookingReach,
  bookingReach,
  clinicRoles,
  rolesIn,
} from './booking-access.ts';
export {
  isDeadlock,
  isDoubleBooking,
  isIdTaken,
  isMergedChart,
  withDeadlockRetry,
} from './db-errors.ts';
export { FOLLOW_UP_PORT, type FollowUpPort, type FollowUpWho } from './follow-up-port.ts';
export { expectedAt } from './free-time.ts';
export {
  type FreeTimeContext,
  type FreeTimeFacts,
  freeTimeContext,
  freeTimeFacts,
  openQueue,
} from './free-time-facts.ts';
export { appointmentInRoom, appointmentsInRoom } from './in-room.ts';
export {
  hasPassed,
  QUEUE_ACTIONS,
  type QueueAction,
  queueRefusal,
  queueTarget,
} from './lifecycle.ts';
export {
  applyChange,
  assertFresh,
  cancelColumns,
  confirmColumns,
  lastEventOf,
  lockAppointment,
  namesByMember,
  namesByUser,
  type Writer,
} from './lifecycle-store.ts';
export { NeedsMovingService } from './needs-moving.service.ts';
export { onlineCounts, onlineFigures, onlineUpcoming } from './online-counts.ts';
export { feeView, similarByChart, similarSeen } from './online-detail.ts';
export {
  type Apart,
  type HoldRow,
  liveHolds,
  type OnlineTaken,
  onlineTaken,
  withoutTaken,
} from './online-holds.ts';
export { patientMarks } from './patient-answers.ts';
export { type Place, type Placed, placeQueue, placeSlot, takeTurns } from './placement.ts';
export { PLAN_BOOKING_PORT, type PlanBookingPort } from './plan-booking-port.ts';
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
  occurrencesById,
  type QueueEntryRow,
  type QueueOccurrenceRow,
  queueItemOf,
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
  keptQueues,
  occurrenceOfAppointment,
  type ShiftHours,
  type ShiftOccurrence,
  shiftOccurrences,
} from './queue-shifts.ts';
export {
  type QueueActor,
  type QueueStatusChange,
  writeQueueNote,
  writeQueueStatus,
} from './queue-write.ts';
export { TODAY_CHANGES_PORT, type TodayChangesPort } from './today-port.ts';
