// The components of the public pages and of a doctor's verification (slice A-11a-03), part of the
// public API: index.ts exports all of this file, so apps import from '@shifa/ui' as for every other
// component. What a page rendered on the server may use is in server.ts ('@shifa/ui/server').
export {
  type BookingDay,
  BookingDays,
  type BookingDaysProps,
} from './booking-days/booking-days.tsx';
export { BookingSteps, type BookingStepsProps } from './booking-steps/booking-steps.tsx';
export {
  type BookingHoldPhase,
  BookingSummary,
  type BookingSummaryProps,
} from './booking-summary/booking-summary.tsx';
export { DoctorCard, type DoctorCardProps } from './doctor-card/doctor-card.tsx';
export { MapBox, type MapBoxProps } from './map-box/map-box.tsx';
export { PaperRow, type PaperRowProps, type PaperState } from './paper-row/paper-row.tsx';
export { TimeButton, type TimeButtonProps } from './time-button/time-button.tsx';
