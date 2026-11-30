// The booking palette (A-04-01, tokens from A-04-02): eight fixed colours an appointment type is
// painted in, light and dark from `--shifa-color-booking-*`. Shared by CalendarGrid's blocks and
// SwatchPicker's swatches; the classes are written out whole so Tailwind finds them.

export const BOOKING_HUES = [
  'teal',
  'blue',
  'indigo',
  'plum',
  'rose',
  'amber',
  'olive',
  'slate',
] as const;

export type BookingHue = (typeof BOOKING_HUES)[number];

/** Background, text and border of each colour. */
export const HUE_CLASSES: Record<BookingHue, string> = {
  teal: 'border-booking-teal-border bg-booking-teal-bg text-booking-teal-fg',
  blue: 'border-booking-blue-border bg-booking-blue-bg text-booking-blue-fg',
  indigo: 'border-booking-indigo-border bg-booking-indigo-bg text-booking-indigo-fg',
  plum: 'border-booking-plum-border bg-booking-plum-bg text-booking-plum-fg',
  rose: 'border-booking-rose-border bg-booking-rose-bg text-booking-rose-fg',
  amber: 'border-booking-amber-border bg-booking-amber-bg text-booking-amber-fg',
  olive: 'border-booking-olive-border bg-booking-olive-bg text-booking-olive-fg',
  slate: 'border-booking-slate-border bg-booking-slate-bg text-booking-slate-fg',
};

/** The dashed «إضافي» border takes the colour's text tone. */
export const HUE_STRONG_BORDER: Record<BookingHue, string> = {
  teal: 'border-booking-teal-fg',
  blue: 'border-booking-blue-fg',
  indigo: 'border-booking-indigo-fg',
  plum: 'border-booking-plum-fg',
  rose: 'border-booking-rose-fg',
  amber: 'border-booking-amber-fg',
  olive: 'border-booking-olive-fg',
  slate: 'border-booking-slate-fg',
};

/** The colours' names (spec gap 32), so a choice never rests on seeing the colour. */
export const HUE_NAMES: Record<'rtl' | 'ltr', Record<BookingHue, string>> = {
  rtl: {
    teal: 'فيروزي',
    blue: 'أزرق',
    indigo: 'نيلي',
    plum: 'برقوقي',
    rose: 'وردي',
    amber: 'كهرماني',
    olive: 'زيتوني',
    slate: 'رمادي',
  },
  ltr: {
    teal: 'Teal',
    blue: 'Blue',
    indigo: 'Indigo',
    plum: 'Plum',
    rose: 'Rose',
    amber: 'Amber',
    olive: 'Olive',
    slate: 'Slate',
  },
};
