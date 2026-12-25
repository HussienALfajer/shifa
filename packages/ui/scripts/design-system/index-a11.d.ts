// The components of A-11a (sheet approved by the owner 2026-12-24, A-11a-01), as documentation;
// bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { ButtonProps } from './index.d.ts';

export interface DoctorCardProps {
  /** With the title: «د. سامر حداد». */
  name: string;
  specialty: string;
  /** The words of the mark («موثّق»); none for a doctor not verified yet. */
  verified?: string;
  /** A picture's address; the initials stand without it. */
  photo?: string;
  branch?: string;
  /** «أقرب موعد», «الدور اليوم»; drawn only with nextValue. */
  nextLabel?: string;
  nextValue?: string;
  /** While the next time is on its way: what a screen reader hears. */
  loading?: string;
  fee?: string;
  actionLabel?: string;
  actionVariant?: Extract<ButtonProps['variant'], 'primary' | 'secondary'>;
  headingLevel?: 2 | 3;
}
export declare const DoctorCard: (props: DoctorCardProps) => unknown;

export interface BookingDaysProps {
  days: {
    /** "YYYY-MM-DD". */
    date: string;
    weekday: string;
    day: string;
    /** «9 أوقات». */
    free?: string;
    /** Not to be chosen, and why. */
    closed?: 'holiday' | 'full';
  }[];
  value?: string;
  defaultValue?: string;
  label?: string;
}
export declare const BookingDays: (props: BookingDaysProps) => unknown;

export interface BookingStepsProps {
  /** From 1. */
  step: number;
  /** 4 by default. */
  total?: number;
  /** «لمن الموعد». */
  label: string;
}
export declare const BookingSteps: (props: BookingStepsProps) => unknown;

export interface BookingSummaryProps {
  /** «الخميس 24/12/2026، 10:15». */
  title: string;
  /** «د. سامر حداد · استشارة جديدة». */
  detail?: string;
  /** Seconds the time is still kept, drawn standing still; under 60 it warns. */
  secondsLeft?: number;
  /** «09:52», in place of the count. */
  endsAtTime?: string;
  /** Without «غيّر». */
  fixed?: boolean;
}
export declare const BookingSummary: (props: BookingSummaryProps) => unknown;

export interface TimeButtonProps {
  /** "HH:mm". */
  time: string;
  /** gone: taken meanwhile. */
  state?: 'free' | 'chosen' | 'gone';
  label?: string;
  href?: string;
}
export declare const TimeButton: (props: TimeButtonProps) => unknown;

export interface PaperRowProps {
  title: string;
  state: 'missing' | 'uploading' | 'ready' | 'rejected' | 'returned' | 'in_review' | 'accepted';
  /** «صورة · 1.8 م.ب», or why it was refused. */
  detail?: string;
  /** What the platform wrote when it returned the paper. */
  note?: string;
  thumbnail?: string;
  /** Without its button. */
  readOnly?: boolean;
  disabled?: boolean;
}
export declare const PaperRow: (props: PaperRowProps) => unknown;

export interface MapBoxProps {
  /** «خريطة فرع الشهباء». */
  label: string;
  /** The map is open (a drawn stand-in here). */
  open?: boolean;
  /** «أظهر الخريطة». */
  askLabel?: string;
  note?: string;
  /** Half as high again. */
  tall?: boolean;
}
export declare const MapBox: (props: MapBoxProps) => unknown;
