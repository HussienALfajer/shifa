// Public surface of the scheduling module: other code imports from here, never from its files.
export {
  activeTypes,
  appointmentBranch,
  type BookingType,
  bookingBranch,
  bookingType,
  lockDoctor,
  overbookLimitOf,
  roomRefs,
  typeListsRooms,
  typeRefs,
} from './booking-facts.ts';
export {
  added,
  BOOKINGS_PORT,
  type BookingsPort,
  dryRun,
  type MovingBooking,
  type MovingScope,
  type TypeUse,
} from './bookings-port.ts';
export {
  activeRooms,
  branchClosures,
  branchDoctors,
  branchHasSchedule,
  doctorsWithHours,
} from './calendar-facts.ts';
export { exceptionsFor, shiftsOf } from './day-plan.ts';
export {
  type DoctorMovingFacts,
  doctorMovingFacts,
  type ExceptionRow,
  roomStates,
  type TypeLimits,
  typeLimits,
} from './moving-facts.ts';
export {
  type DoctorWeek,
  doctorWeeks,
  type OfferedType,
  offeredTypes,
  saveBring,
  scheduleById,
} from './public-setup.ts';
export {
  datesBetween,
  RESOLVE_MAX_DAYS,
  type ResolvedShift,
  resolveShifts,
} from './resolve.ts';
export {
  anyHours,
  archiveLeftSchedules,
  memberOfUser,
  scheduleBranchesOf,
} from './schedule-store.ts';
export { SchedulingModule } from './scheduling.module.ts';
export {
  activeTypeLinks,
  linkServiceTypes,
  type TypeMoved,
  typesOfServices,
} from './service-links.ts';
export { TURNS_PORT, type TurnPlace, type TurnsPort } from './turns-port.ts';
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
