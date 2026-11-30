// Public surface of the scheduling module: other code imports from here, never from its files.
export {
  type BookingType,
  bookingBranch,
  bookingType,
  lockDoctor,
  overbookLimitOf,
  roomRefs,
  typeListsRooms,
  typeRefs,
} from './booking-facts.ts';
export { shiftsOf } from './day-plan.ts';
export {
  datesBetween,
  RESOLVE_MAX_DAYS,
  type ResolvedShift,
  resolveShifts,
} from './resolve.ts';
export { archiveLeftSchedules, memberOfUser } from './schedule-store.ts';
export { SchedulingModule } from './scheduling.module.ts';
export {
  addDays,
  DEFAULT_TIME_ZONE,
  dayBounds,
  instantOf,
  offsetMinutes,
  todayIn,
  type WallClock,
  wallClockOf,
} from './zone.ts';
