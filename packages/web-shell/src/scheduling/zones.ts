// A branch's time zone in the branch form (slice A-04-08 part 2; `A04BranchZone` rows "The zone
// field" and "Save"; criteria 1, 30; gap 36): the short list first (Damascus, then the zones of the
// neighbours and of the diaspora's main cities), then every zone the browser knows, each with its
// Arabic city where the clinic would say it, its own city name otherwise (so «بير» and «Tokyo» both
// find one), and its offset from UTC in winter and in summer. The offsets come from the browser's
// own time zone data, never a table here.
import type { Schemas } from '@shifa/api-client-ts';
import type { SchedulingKey } from '@shifa/i18n';
import type { SchedulingText } from './text.ts';

/** The short list, led by the default zone (gap 36). */
export const SHORT_ZONES = [
  'Asia/Damascus',
  'Europe/Istanbul',
  'Asia/Amman',
  'Asia/Baghdad',
  'Asia/Riyadh',
  'Asia/Beirut',
  'Asia/Dubai',
  'Europe/Berlin',
] as const;

const COUNTRY: Record<(typeof SHORT_ZONES)[number], SchedulingKey> = {
  'Asia/Damascus': 'countrySyria',
  'Europe/Istanbul': 'countryTurkey',
  'Asia/Amman': 'countryJordan',
  'Asia/Baghdad': 'countryIraq',
  'Asia/Riyadh': 'countrySaudi',
  'Asia/Beirut': 'countryLebanon',
  'Asia/Dubai': 'countryUae',
  'Europe/Berlin': 'countryGermany',
};

/** The cities the clinic says in Arabic; any other zone by its own name. */
export const ZONE_CITY: Record<string, SchedulingKey> = {
  'Asia/Damascus': 'zoneDamascus',
  'Europe/Istanbul': 'zoneIstanbul',
  'Asia/Amman': 'zoneAmman',
  'Asia/Baghdad': 'zoneBaghdad',
  'Asia/Riyadh': 'zoneRiyadh',
  'Asia/Beirut': 'zoneBeirut',
  'Asia/Dubai': 'zoneDubai',
  'Europe/Berlin': 'zoneBerlin',
  'Africa/Cairo': 'zoneCairo',
  'Asia/Kuwait': 'zoneKuwait',
  'Asia/Qatar': 'zoneQatar',
  'Asia/Bahrain': 'zoneBahrain',
  'Asia/Muscat': 'zoneMuscat',
  'Asia/Aden': 'zoneAden',
  'Asia/Jerusalem': 'zoneJerusalem',
  'Asia/Gaza': 'zoneGaza',
  'Africa/Tripoli': 'zoneTripoli',
  'Africa/Tunis': 'zoneTunis',
  'Africa/Algiers': 'zoneAlgiers',
  'Africa/Casablanca': 'zoneCasablanca',
  'Africa/Khartoum': 'zoneKhartoum',
  'Asia/Nicosia': 'zoneNicosia',
  'Asia/Tehran': 'zoneTehran',
  'Europe/London': 'zoneLondon',
  'Europe/Paris': 'zoneParis',
  'Europe/Amsterdam': 'zoneAmsterdam',
  'Europe/Brussels': 'zoneBrussels',
  'Europe/Vienna': 'zoneVienna',
  'Europe/Stockholm': 'zoneStockholm',
  'Europe/Copenhagen': 'zoneCopenhagen',
  'Europe/Oslo': 'zoneOslo',
  'Europe/Athens': 'zoneAthens',
  'Europe/Moscow': 'zoneMoscow',
  'Europe/Kyiv': 'zoneKyiv',
  'Europe/Kiev': 'zoneKyiv',
  'America/New_York': 'zoneNewYork',
  'America/Toronto': 'zoneToronto',
  'America/Chicago': 'zoneChicago',
  'America/Los_Angeles': 'zoneLosAngeles',
  'America/Sao_Paulo': 'zoneSaoPaulo',
  'Australia/Sydney': 'zoneSydney',
  'Asia/Tokyo': 'zoneTokyo',
  'Asia/Karachi': 'zoneKarachi',
  'Asia/Kolkata': 'zoneKolkata',
  'Asia/Calcutta': 'zoneKolkata',
  'Asia/Shanghai': 'zoneShanghai',
  UTC: 'zoneUtc',
};

/** The zone's own city, as IANA spells it without underscores («Buenos Aires»). */
const ownCity = (zone: string) => (zone.split('/').at(-1) ?? zone).replaceAll('_', ' ');

/** «دمشق»; a zone the clinic does not name in Arabic by its own city. */
export function zoneCity(text: SchedulingText, zone: string): string {
  const key = ZONE_CITY[zone];
  return key ? text(key) : ownCity(zone);
}

/** Minutes east of UTC in `zone` at `at`. */
function offsetAt(zone: string, at: number): number {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value;
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(part ?? '');
  if (!m) return 0;
  const minutes = Number(m[2]) * 60 + Number(m[3]);
  return m[1] === '-' ? -minutes : minutes;
}

/** `+3`, `+5:30`, `-4`. */
function signed(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  const h = String(Math.floor(abs / 60));
  const m = abs % 60;
  return m === 0 ? `${sign}${h}` : `${sign}${h}:${String(m).padStart(2, '0')}`;
}

const offsets = new Map<string, { standard: number; summer: number }>();

/** The zone's offsets this year: the smaller is its standard time, the larger its summer time. */
function offsetsOf(zone: string, now: number): { standard: number; summer: number } {
  const year = new Date(now).getUTCFullYear();
  const key = `${zone}@${String(year)}`;
  const known = offsets.get(key);
  if (known) return known;
  const winter = offsetAt(zone, Date.UTC(year, 0, 15));
  const july = offsetAt(zone, Date.UTC(year, 6, 15));
  const found = { standard: Math.min(winter, july), summer: Math.max(winter, july) };
  offsets.set(key, found);
  return found;
}

/** «UTC+3», or «UTC+2، صيفًا +3» for a zone with summer time. */
export function offsetText(text: SchedulingText, zone: string, now = Date.now()): string {
  const { standard, summer } = offsetsOf(zone, now);
  const base = `UTC${signed(standard)}`;
  return standard === summer
    ? base
    : text('offsetSummer', { standard: base, summer: signed(summer) });
}

/** The card's «إسطنبول (UTC+3)». */
export function zoneLabel(text: SchedulingText, zone: string, now = Date.now()): string {
  return `${zoneCity(text, zone)} (${offsetText(text, zone, now)})`;
}

export interface ZoneOption {
  value: string;
  label: string;
}

let every: string[] | undefined;

/** Every zone the browser knows, and `UTC`. */
function allZones(): string[] {
  every ??= [...new Set([...Intl.supportedValuesOf('timeZone'), 'UTC'])];
  return every;
}

/**
 * The field's items: the short list first («دمشق · سوريا (UTC+3)»), then every other zone by its
 * label («القاهرة · Cairo (UTC+2، صيفًا +3)», «Tokyo (UTC+9)»).
 */
export function zoneOptions(text: SchedulingText, now = Date.now()): ZoneOption[] {
  const short: ZoneOption[] = SHORT_ZONES.map((zone) => ({
    value: zone,
    label: `${zoneCity(text, zone)} · ${text(COUNTRY[zone])} (${offsetText(text, zone, now)})`,
  }));
  const shortSet = new Set<string>(SHORT_ZONES);
  const rest = allZones()
    .filter((zone) => !shortSet.has(zone))
    .map((zone) => {
      const key = ZONE_CITY[zone];
      const own = ownCity(zone);
      const city = key ? `${text(key)} · ${own}` : own;
      return { value: zone, label: `${city} (${offsetText(text, zone, now)})` };
    })
    .sort((a, b) => a.label.localeCompare(b.label, 'ar'));
  return [...short, ...rest];
}

/** The save's body for a new zone, with the branch's stamp the form read (409 `stale`). */
export function zoneChange(
  branch: Pick<Schemas['Branch'], 'updatedAt'>,
  timeZone: string,
): Schemas['UpdateBranchRequest'] {
  return { timeZone, expectedUpdatedAt: branch.updatedAt };
}
