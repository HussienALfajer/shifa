// What a voice pack says (spec A-10 criteria 1, 2; ADR-0059; OD-270): the clips of every pack, by
// their stable keys, and the exact words of each. Numbers and destinations are whole recorded
// phrases, never put together from parts. Plain text without tashkeel: spike S6's wording, heard
// right by the owner. Pure and free of the schemas: the generator, the API and the screens share it.

const UNITS = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const TEENS = [
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUNDREDS = [
  '',
  'مئة',
  'مئتان',
  'ثلاثمئة',
  'أربعمئة',
  'خمسمئة',
  'ستمئة',
  'سبعمئة',
  'ثمانمئة',
  'تسعمئة',
];

/** The numbers a pack says. */
export const VOICE_NUMBERS = { first: 1, last: 999, reviewedFirst: 300 } as const;

function below100(n: number): string {
  if (n < 10) return UNITS[n] ?? '';
  if (n < 20) return TEENS[n - 10] ?? '';
  const tens = TENS[Math.floor(n / 10)] ?? '';
  const unit = n % 10;
  // The unit comes first: «واحد وعشرون».
  return unit === 0 ? tens : `${UNITS[unit] ?? ''} و${tens}`;
}

/** 1–999 in words, as read after «الرقم» and «رقم». */
export function numberWords(n: number): string {
  if (!Number.isInteger(n) || n < VOICE_NUMBERS.first || n > VOICE_NUMBERS.last) {
    throw new RangeError('a voice pack says 1 to 999');
  }
  const rest = n % 100;
  if (n < 100) return below100(rest);
  const hundreds = HUNDREDS[Math.floor(n / 100)] ?? '';
  return rest === 0 ? hundreds : `${hundreds} و${below100(rest)}`;
}

export const VOICE_PHRASE_GROUPS = ['clinic', 'room', 'chair', 'place'] as const;
export type VoicePhraseGroupName = (typeof VOICE_PHRASE_GROUPS)[number];

/** A ready destination: `text` as the owner picks it, `spoken` as it is recorded. */
export interface VoicePhraseEntry {
  readonly key: string;
  readonly group: VoicePhraseGroupName;
  readonly text: string;
  readonly spoken: string;
}

const numbered = (
  group: VoicePhraseGroupName,
  noun: string,
  count: number,
): readonly VoicePhraseEntry[] =>
  Array.from({ length: count }, (_, i) => ({
    key: `d.${group}.${String(i + 1)}`,
    group,
    text: `${noun} رقم ${String(i + 1)}`,
    spoken: `إلى ${noun} رقم ${numberWords(i + 1)}`,
  }));

const PLACES: readonly (readonly [slug: string, name: string])[] = [
  ['examination', 'غرفة الفحص'],
  ['consultation', 'غرفة المعاينة'],
  ['procedures', 'غرفة الإجراءات'],
  ['dressing', 'غرفة الضماد'],
  ['nursing', 'غرفة التمريض'],
  ['imaging', 'غرفة التصوير'],
  ['laboratory', 'المختبر'],
  ['pharmacy', 'الصيدلية'],
  ['reception', 'الاستقبال'],
  ['accounting', 'المحاسبة'],
  ['administration', 'الإدارة'],
  ['ground_floor', 'الطابق الأرضي'],
  ['first_floor', 'الطابق الأول'],
  ['second_floor', 'الطابق الثاني'],
];

/** The 64 ready destinations (criterion 2). Keys are stored per room: never rename one. */
export const VOICE_PHRASES: readonly VoicePhraseEntry[] = [
  ...numbered('clinic', 'العيادة', 20),
  ...numbered('room', 'الغرفة', 20),
  ...numbered('chair', 'الكرسي', 10),
  ...PLACES.map(([slug, name]) => ({
    key: `d.place.${slug}`,
    group: 'place' as const,
    text: name,
    spoken: `إلى ${name}`,
  })),
];

export const CHIME_KEY = 'chime';
export const LOOK_KEY = 'look';
export const numberKey = (n: number): string => `n.${String(n)}`;

export const VOICE_CLIP_GROUPS = ['base', 'destinations', 'low', 'high'] as const;
/** `low`: 1–300, needed to publish (OD-272); `high`: usable one by one as approved. */
export type VoiceClipGroupName = (typeof VOICE_CLIP_GROUPS)[number];

export interface VoiceClipEntry {
  readonly key: string;
  readonly group: VoiceClipGroupName;
  /** The words recorded; of the chime, its name for the list. */
  readonly text: string;
}

/** Every clip of a pack, in the order it is listened to. */
export const VOICE_CLIPS: readonly VoiceClipEntry[] = [
  { key: CHIME_KEY, group: 'base', text: 'النغمة' },
  { key: LOOK_KEY, group: 'base', text: 'انظر إلى الشاشة' },
  ...VOICE_PHRASES.map(({ key, spoken }) => ({
    key,
    group: 'destinations' as const,
    text: spoken,
  })),
  ...Array.from({ length: VOICE_NUMBERS.last }, (_, i) => ({
    key: numberKey(i + 1),
    group: i < VOICE_NUMBERS.reviewedFirst ? ('low' as const) : ('high' as const),
    text: `الرقم ${numberWords(i + 1)}`,
  })),
];

const BY_KEY = new Map(VOICE_CLIPS.map((clip) => [clip.key, clip]));

export const voiceClip = (key: string): VoiceClipEntry | undefined => BY_KEY.get(key);

/** A pack is published once all of these are «صحيح» (criterion 10). */
export const REQUIRED_VOICE_CLIPS: readonly VoiceClipEntry[] = VOICE_CLIPS.filter(
  (c) => c.group !== 'high',
);

/** The list of wrong clips the page writes (criterion 44): a key per line, then its words. */
export const wrongClipsText = (clips: readonly { key: string; text: string }[]): string =>
  clips.map(({ key, text }) => `${key}\t${text}\n`).join('');

/** The keys of such a list; throws on a line that names no clip. */
export function readWrongClips(list: string): string[] {
  const keys = list
    .split(/\r?\n/)
    .map((line) => line.replace(/^\uFEFF/, '').trim())
    .filter((line) => line !== '')
    .map((line) => line.split(/\s/)[0] ?? '');
  const unknown = keys.find((key) => !BY_KEY.has(key));
  if (unknown !== undefined) throw new Error(`not a clip of a voice pack: ${unknown}`);
  return [...new Set(keys)];
}
