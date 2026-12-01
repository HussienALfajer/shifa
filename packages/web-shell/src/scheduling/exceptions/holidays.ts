// Syria's official holidays as one-tap closures (slice A-04-08; improvement 29, criterion 26):
// a static list in the web app, no API. Fixed dates from Decree 188 of 2025 (SANA, 5 Oct 2025,
// sana.sy/presidency/2299819) and Nowruz from Decree 13 of 2026 (sana.sy/presidency/2376054);
// moon-sighting dates are estimates (timeanddate.com/holidays/syria/2027) and marked so, to be
// corrected when announced. Easter dates are computed. Checked 2026-12-01.
import type { SchedulingKey } from '@shifa/i18n';

export interface Holiday {
  name: SchedulingKey;
  from: string;
  to: string;
  /** A moon-sighting date: «تقديري» until announced. */
  estimated: boolean;
}

/** Syria (`SY`), the only country of Release 1; one entry per occurrence, by date. */
const SYRIA: readonly Holiday[] = [
  { name: 'holidayLiberation', from: '2026-12-08', to: '2026-12-08', estimated: false },
  { name: 'holidayChristmas', from: '2026-12-25', to: '2026-12-25', estimated: false },
  { name: 'holidayNewYear', from: '2027-01-01', to: '2027-01-01', estimated: false },
  { name: 'holidayFitr', from: '2027-03-10', to: '2027-03-12', estimated: true },
  { name: 'holidayRevolution', from: '2027-03-18', to: '2027-03-18', estimated: false },
  { name: 'holidayMotherNowruz', from: '2027-03-21', to: '2027-03-21', estimated: false },
  { name: 'holidayEasterWestern', from: '2027-03-28', to: '2027-03-28', estimated: false },
  { name: 'holidayEvacuation', from: '2027-04-17', to: '2027-04-17', estimated: false },
  { name: 'holidayLabour', from: '2027-05-01', to: '2027-05-01', estimated: false },
  { name: 'holidayEasterEastern', from: '2027-05-02', to: '2027-05-02', estimated: false },
  { name: 'holidayAdha', from: '2027-05-16', to: '2027-05-19', estimated: true },
  { name: 'holidayHijri', from: '2027-06-06', to: '2027-06-06', estimated: true },
  { name: 'holidayMawlid', from: '2027-08-15', to: '2027-08-15', estimated: true },
  { name: 'holidayLiberation', from: '2027-12-08', to: '2027-12-08', estimated: false },
  { name: 'holidayChristmas', from: '2027-12-25', to: '2027-12-25', estimated: false },
];

/** The next `count` holidays not yet ended on `today`. */
export function upcomingHolidays(today: string, count = 3): Holiday[] {
  return SYRIA.filter((h) => h.to >= today).slice(0, count);
}
