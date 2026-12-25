// '@shifa/ui/booking' (slice A-11a-05): what a patient's booking and «مواعيدي» need in the browser
// (apps/booking-web), so their script holds these parts and not the whole library: the clinics'
// pages themselves still draw from '@shifa/ui/server' and send no script for it. The styles of both
// are in `@shifa/ui/booking.css`.
export { type BookingDay, BookingDays } from './booking-days/booking-days.tsx';
export { BookingSteps } from './booking-steps/booking-steps.tsx';
export { type BookingHoldPhase, BookingSummary } from './booking-summary/booking-summary.tsx';
export { Button, type ButtonProps } from './button/button.tsx';
export { Checkbox } from './checkbox/checkbox.tsx';
export { Dialog, DialogActions, DialogClose, DialogContent } from './dialog/dialog.tsx';
export { Input } from './input/input.tsx';
export { NumberInput } from './number-input/number-input.tsx';
export { DirectionProvider } from './providers/direction-provider.tsx';
export { QrCode } from './qr-code/qr-code.tsx';
export { Radio, RadioGroup } from './radio/radio.tsx';
export { Select } from './select/select.tsx';
export * from './server.ts';
export { SkeletonGroup, SkeletonText } from './skeleton/skeleton.tsx';
export { Spinner } from './spinner/spinner.tsx';
