// The words of patients' messages (spec A-09 criteria 1, 4, 5; slice A-09-03): which events there are,
// the placeholders each may use, Shifa's own wordings, and `messageText`, the one function that puts
// values into a wording: the page draws its live sample with it and the server builds the message.
// No event has a placeholder for the appointment's type, a diagnosis, a service, an amount or a file
// number, so no text can hold one. Texts are Arabic, as every product text a patient reads.
import { z } from 'zod';

/**
 * What became of a request to book or move online (A-11a criterion 22): always told, in Shifa's own
 * words, so the clinic's page of messages neither lists nor edits them.
 */
export const REQUEST_EVENTS = [
  'request_accepted',
  'request_declined',
  'request_unanswered',
] as const;

/** `reminder` is a day before, `reminder_soon` two hours; `follow_up` is sent by hand (A-09-04). */
export const CLINIC_EVENTS = [
  'booked',
  'moved',
  'cancelled',
  'reminder',
  'reminder_soon',
  'delay',
  'delay_cleared',
  'follow_up',
  'installment',
] as const;
export const ClinicEvent = z.enum(CLINIC_EVENTS).meta({ id: 'ClinicEvent' });
export type ClinicEvent = z.infer<typeof ClinicEvent>;

export const MESSAGE_EVENTS = [...CLINIC_EVENTS, ...REQUEST_EVENTS] as const;
export const MessageEvent = z.enum(MESSAGE_EVENTS).meta({ id: 'MessageEvent' });
export type MessageEvent = z.infer<typeof MessageEvent>;

/** How a message stands; `manual` waits for a member, `called` was told by phone. */
export const MESSAGE_STATES = [
  'waiting',
  'sent',
  'delivered',
  'read',
  'failed',
  'maybe',
  'dropped',
  'manual',
  'called',
] as const;
export const MessageState = z.enum(MESSAGE_STATES).meta({ id: 'MessageState' });
export type MessageState = z.infer<typeof MessageState>;

/** Never switched off (criterion 6). */
export const LOCKED_EVENTS: ReadonlySet<MessageEvent> = new Set([
  'moved',
  'cancelled',
  ...REQUEST_EVENTS,
]);

/** What a clinic that never touched the page has: the reminder two hours before is off (2). */
export const eventOnAtFirst = (event: MessageEvent): boolean => event !== 'reminder_soon';

export const MESSAGE_RULES = {
  wordingsMin: 3,
  wordingsMax: 5,
  /** Of a wording as written, and of the message with its values in it. */
  textMax: 500,
  messageMax: 900,
  /** A longer name (person, doctor, clinic, branch) is cut. */
  nameMax: 60,
  /** Nothing leaves by itself between these, on the branch's clock. */
  quietFrom: '21:00',
  quietTo: '08:00',
} as const;

export const MessagePlaceholderKey = z
  .enum(['name', 'day', 'time', 'new_time', 'doctor', 'clinic', 'branch', 'branch_phone'])
  .meta({ id: 'MessagePlaceholderKey' });
export type MessagePlaceholderKey = z.infer<typeof MessagePlaceholderKey>;

/** What stands between the braces of a wording. */
export const PLACEHOLDER_WORDS: Readonly<Record<MessagePlaceholderKey, string>> = {
  name: 'الاسم',
  day: 'اليوم',
  time: 'الوقت',
  new_time: 'الوقت الجديد',
  doctor: 'الطبيب',
  clinic: 'العيادة',
  branch: 'الفرع',
  branch_phone: 'هاتف الفرع',
};

const APPOINTMENT = ['name', 'day', 'time', 'doctor', 'clinic', 'branch', 'branch_phone'] as const;

/** The placeholders an event's wordings may use; those marked must all be there. */
export const EVENT_PLACEHOLDERS: Readonly<
  Record<MessageEvent, Partial<Record<MessagePlaceholderKey, 'required' | 'optional'>>>
> = {
  booked: required(APPOINTMENT),
  moved: required(APPOINTMENT),
  cancelled: required(APPOINTMENT),
  reminder: required(APPOINTMENT),
  reminder_soon: required(APPOINTMENT),
  delay: {
    ...required(['name', 'time', 'new_time', 'doctor', 'clinic', 'branch_phone']),
    branch: 'optional',
  },
  delay_cleared: {
    ...required(['name', 'time', 'doctor', 'clinic', 'branch_phone']),
    branch: 'optional',
  },
  follow_up: {
    ...required(['name', 'day', 'doctor', 'clinic', 'branch_phone']),
    branch: 'optional',
  },
  installment: { ...required(['name', 'day', 'clinic', 'branch_phone']), branch: 'optional' },
  request_accepted: required(APPOINTMENT),
  request_declined: required(APPOINTMENT),
  request_unanswered: required(APPOINTMENT),
};

function required(keys: readonly MessagePlaceholderKey[]) {
  return Object.fromEntries(keys.map((key) => [key, 'required' as const])) as Partial<
    Record<MessagePlaceholderKey, 'required' | 'optional'>
  >;
}

/** Shifa's own wordings, which «استعادة النصوص الأصلية» brings back. */
export const ORIGINAL_WORDINGS: Readonly<Record<MessageEvent, readonly string[]>> = {
  booked: [
    'تم حجز موعد {الاسم} {اليوم} {الوقت} مع {الطبيب} في {العيادة}، {الفرع}. للاستفسار {هاتف الفرع}.',
    '{العيادة}، {الفرع}: موعد {الاسم} مع {الطبيب} {اليوم} {الوقت}. إن تغيّر شيء فاتصلوا بنا: {هاتف الفرع}.',
    'مرحبًا، سجّلنا موعد {الاسم} {اليوم} {الوقت}. الطبيب: {الطبيب}. المكان: {العيادة}، {الفرع}. الهاتف {هاتف الفرع}.',
  ],
  moved: [
    'نُقل موعد {الاسم} إلى {اليوم} {الوقت} مع {الطبيب} في {العيادة}، {الفرع}. إن لم يناسبكم الوقت فاتصلوا بنا: {هاتف الفرع}.',
    '{العيادة}، {الفرع}: صار موعد {الاسم} مع {الطبيب} {اليوم} {الوقت}. لتغييره اتصلوا بنا: {هاتف الفرع}.',
    'تغيّر وقت موعد {الاسم}. الموعد الجديد: {اليوم} {الوقت} مع {الطبيب}، {العيادة}، {الفرع}. للاستفسار {هاتف الفرع}.',
  ],
  cancelled: [
    'أُلغي موعد {الاسم} {اليوم} {الوقت} مع {الطبيب} في {العيادة}، {الفرع}. لحجز موعد آخر اتصلوا بنا: {هاتف الفرع}.',
    '{العيادة}، {الفرع}: موعد {الاسم} مع {الطبيب} {اليوم} {الوقت} أُلغي. للحجز من جديد {هاتف الفرع}.',
    'نعتذر، لن يكون موعد {الاسم} {اليوم} {الوقت} مع {الطبيب} قائمًا. لاختيار وقت آخر: {العيادة}، {الفرع}، {هاتف الفرع}.',
  ],
  reminder: [
    'تذكير: موعد {الاسم} {اليوم} {الوقت} مع {الطبيب} في {العيادة}، {الفرع}. للتأكيد أرسل: تأكيد. للإلغاء أرسل: إلغاء. الهاتف {هاتف الفرع}.',
    'مرحبًا، موعد {الاسم} مع {الطبيب} {اليوم} {الوقت} محجوز باسمكم في {العيادة}، {الفرع}. أرسل «تأكيد» إن كنتم قادمين، أو «إلغاء» ليستفيد مريض آخر. {هاتف الفرع}',
    'نذكّركم بموعد {الاسم} {اليوم} {الوقت}. الطبيب: {الطبيب}. المكان: {العيادة}، {الفرع}. الرد بكلمة «تأكيد» أو «إلغاء» يكفي. {هاتف الفرع}',
    '{العيادة}، {الفرع}: ينتظركم {الطبيب} {اليوم} {الوقت} (موعد {الاسم}). أرسل «تأكيد» أو «إلغاء». للاستفسار {هاتف الفرع}',
  ],
  reminder_soon: [
    'اقترب موعد {الاسم}: {اليوم} {الوقت} مع {الطبيب} في {العيادة}، {الفرع}. الهاتف {هاتف الفرع}.',
    '{العيادة}، {الفرع}: ننتظر {الاسم} {اليوم} {الوقت} عند {الطبيب}. إن تأخرتم فاتصلوا بنا: {هاتف الفرع}.',
    'تذكير بموعد {الاسم} {اليوم} {الوقت} مع {الطبيب}. المكان: {العيادة}، {الفرع}. للاستفسار {هاتف الفرع}.',
  ],
  delay: [
    '{العيادة}، {الفرع}: تأخر {الطبيب} اليوم. موعد {الاسم} {الوقت} صار متوقعًا قرابة {الوقت الجديد}. نعتذر عن التأخير. الهاتف {هاتف الفرع}.',
    'نعتذر، {الطبيب} متأخر اليوم. موعد {الاسم} {الوقت} يُتوقع قرابة {الوقت الجديد}. {العيادة}، {الفرع}، {هاتف الفرع}.',
    'موعد {الاسم} {الوقت} مع {الطبيب} تأخر، والمتوقع الآن قرابة {الوقت الجديد}. شكرًا لصبركم. {العيادة}، {الفرع}، {هاتف الفرع}.',
  ],
  delay_cleared: [
    '{العيادة}، {الفرع}: زال تأخر {الطبيب}، وموعد {الاسم} في وقته الأول {الوقت}. الهاتف {هاتف الفرع}.',
    'وصل {الطبيب}. موعد {الاسم} يعود إلى وقته {الوقت}. {العيادة}، {الفرع}، {هاتف الفرع}.',
    'لم يعد هناك تأخير: موعد {الاسم} مع {الطبيب} {الوقت} كما كان. {العيادة}، {الفرع}، {هاتف الفرع}.',
  ],
  follow_up: [
    '{العيادة}، {الفرع}: حان موعد متابعة {الاسم} مع {الطبيب}، قرابة {اليوم}. لحجز وقت يناسبكم اتصلوا بنا: {هاتف الفرع}.',
    'طلب {الطبيب} أن يراجع {الاسم} قرابة {اليوم}، ولم يُحجز موعد بعد. للحجز: {العيادة}، {الفرع}، {هاتف الفرع}.',
    'نذكّركم بمراجعة {الاسم} لدى {الطبيب} قرابة {اليوم}. احجزوا من {العيادة}، {الفرع}: {هاتف الفرع}.',
  ],
  installment: [
    '{العيادة}: نذكّركم بقسط موعده {اليوم} باسم {الاسم}. للاستفسار {هاتف الفرع}.',
    'تذكير من {العيادة}، {الفرع}: يستحق {اليوم} قسط باسم {الاسم}. الهاتف {هاتف الفرع}.',
    'مرحبًا، موعد القسط القادم باسم {الاسم} هو {اليوم}. {العيادة}، {الفرع}، {هاتف الفرع}.',
  ],
  request_accepted: [
    'قبلت العيادة طلبكم: موعد {الاسم} {اليوم} {الوقت} مع {الطبيب} في {العيادة}، {الفرع}. للاستفسار {هاتف الفرع}.',
    '{العيادة}، {الفرع}: ثبت موعد {الاسم} مع {الطبيب} {اليوم} {الوقت}. إن تغيّر شيء فاتصلوا بنا: {هاتف الفرع}.',
    'تم تأكيد طلب الحجز باسم {الاسم}: {اليوم} {الوقت} مع {الطبيب}. المكان: {العيادة}، {الفرع}. الهاتف {هاتف الفرع}.',
  ],
  request_declined: [
    'نعتذر، لم تستطع العيادة قبول طلب {الاسم} {اليوم} {الوقت} مع {الطبيب}. إن كان لكم موعد قبله فهو باقٍ كما هو. لاختيار وقت آخر: {العيادة}، {الفرع}، {هاتف الفرع}.',
    '{العيادة}، {الفرع}: الوقت المطلوب لـ{الاسم} مع {الطبيب} {اليوم} {الوقت} غير متاح. لم يتغير أي موعد محجوز لكم. لطلب وقت آخر {هاتف الفرع}.',
    'لم يُقبل طلب الوقت {اليوم} {الوقت} مع {الطبيب} باسم {الاسم}، ومواعيدكم المحجوزة كما هي. يمكنكم طلب وقت آخر أو الاتصال بنا: {العيادة}، {الفرع}، {هاتف الفرع}.',
  ],
  request_unanswered: [
    'نعتذر، لم تؤكد العيادة طلب {الاسم} {اليوم} {الوقت} مع {الطبيب} في المهلة المحددة، فلم يُحجز هذا الوقت. إن كان لكم موعد قبله فهو باقٍ كما هو. {العيادة}، {الفرع}، {هاتف الفرع}.',
    '{العيادة}، {الفرع}: انتهى طلب {الاسم} مع {الطبيب} {اليوم} {الوقت} دون رد. لم يتغير أي موعد محجوز لكم. لطلب وقت آخر اتصلوا بنا: {هاتف الفرع}.',
    'طلب الوقت {اليوم} {الوقت} مع {الطبيب} باسم {الاسم} لم يؤكَّد، ومواعيدكم المحجوزة كما هي. لاختيار وقت آخر: {العيادة}، {الفرع}، {هاتف الفرع}.',
  ],
};

export type WordingFault =
  | 'placeholder_missing'
  | 'link_not_allowed'
  | 'too_long'
  | 'unknown_placeholder';

/** A web address in any of its usual forms: a link in a message gets a number banned (ADR-0036). */
const LINK = /https?:|www\.|[a-z0-9-]\.[a-z]{2,}/i;
const TOKEN = /\{([^{}]*)\}/g;
const KEY_OF = new Map(
  Object.entries(PLACEHOLDER_WORDS).map(([key, word]) => [word, key as MessagePlaceholderKey]),
);

/** Why a wording may not be saved (criterion 5), first fault first; null for a good one. */
export function wordingFault(event: MessageEvent, text: string): WordingFault | null {
  if (text.length > MESSAGE_RULES.textMax) return 'too_long';
  if (LINK.test(text)) return 'link_not_allowed';
  const allowed = EVENT_PLACEHOLDERS[event];
  const used = new Set<MessagePlaceholderKey>();
  for (const [, word = ''] of text.matchAll(TOKEN)) {
    const key = KEY_OF.get(word);
    if (key === undefined || allowed[key] === undefined) return 'unknown_placeholder';
    used.add(key);
  }
  if (/[{}]/.test(text.replace(TOKEN, ''))) return 'unknown_placeholder';
  const missing = Object.entries(allowed).some(
    ([key, need]) => need === 'required' && !used.has(key as MessagePlaceholderKey),
  );
  return missing ? 'placeholder_missing' : null;
}

export type MessageValues = Partial<Record<MessagePlaceholderKey, string>>;

/** A name inside a message: one line, no control or direction mark, never longer than the rule. */
export function messageName(name: string): string {
  const plain = name.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim();
  const letters = Array.from(plain);
  if (letters.length <= MESSAGE_RULES.nameMax) return plain;
  return `${letters
    .slice(0, MESSAGE_RULES.nameMax - 1)
    .join('')
    .trimEnd()}…`;
}

/** A phone as it is read, kept left to right inside an Arabic line. */
export const messagePhone = (phone: string): string => (phone === '' ? '' : `\u2066${phone}\u2069`);

/** The wording with its values; a value is put in as it is, never read again as a wording. */
export function messageText(wording: string, values: MessageValues): string {
  const text = wording.replace(TOKEN, (_token, word: string) => {
    const key = KEY_OF.get(word);
    return key === undefined ? '' : (values[key] ?? '');
  });
  return text.length <= MESSAGE_RULES.messageMax
    ? text
    : `${text.slice(0, MESSAGE_RULES.messageMax - 1)}…`;
}

/** The page's live sample: made-up people and places. Its day is tomorrow, which the server names. */
export const SAMPLE_VALUES: Readonly<Record<Exclude<MessagePlaceholderKey, 'day'>, string>> = {
  name: 'ريم',
  time: '10:15',
  new_time: '10:55',
  doctor: 'د. سامر حداد',
  clinic: 'مجمع النجار الطبي',
  branch: 'فرع الشهباء',
  branch_phone: messagePhone('021 000 0000'),
};
