// '@shifa/ui/server' (slice A-11a-03): the parts of @shifa/ui that hold no hook, no context and no
// handler, so apps/booking-web draws them on the server and sends no script for them. Nothing here
// may reach UI SDK or a React hook (test/server-entry.test.ts).
export { Portrait, type PortraitProps } from './avatar/portrait.tsx';
export { Badge, type BadgeProps } from './badge/badge.tsx';
export {
  type ButtonSize,
  type ButtonVariant,
  buttonClasses,
  buttonIconSize,
} from './button/look.ts';
export { Callout, type CalloutProps } from './callout/callout.tsx';
export { DoctorCard, type DoctorCardProps } from './doctor-card/doctor-card.tsx';
export { EmptyState, type EmptyStateProps } from './empty-state/empty-state.tsx';
export { Icon, type IconName, type IconProps } from './icons/icon.tsx';
export { cn } from './lib/cn.ts';
export { MapBox, type MapBoxProps } from './map-box/map-box.tsx';
export { TimeButton, type TimeButtonProps } from './time-button/time-button.tsx';
