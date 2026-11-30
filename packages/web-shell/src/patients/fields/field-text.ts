// The words of «حقول ملف المريض» (slice A-03-10; `A03Fields`): a type's word and icon, the flags
// as badges, and the roles line («يراه الكل · يعدّله الاستقبال والمالك»).
import type { PatientsKey } from '@shifa/i18n';
import type { IconName, RecordListDetail } from '@shifa/ui';
import type { FieldDefinition } from '../data.ts';
import type { PatientText } from '../text.ts';

export type FieldType = FieldDefinition['type'];
export type Role = FieldDefinition['viewRoles'][number];

export const TYPES = [
  'text',
  'long_text',
  'number',
  'date',
  'single_choice',
  'multi_choice',
  'yes_no',
  'phone',
] as const satisfies readonly FieldType[];

export const TYPE_WORD = {
  text: 'typeText',
  long_text: 'typeLongText',
  number: 'typeNumber',
  date: 'typeDate',
  single_choice: 'typeSingle',
  multi_choice: 'typeMulti',
  yes_no: 'typeYesNo',
  phone: 'typePhone',
} as const satisfies Record<FieldType, PatientsKey>;

export const TYPE_ICON = {
  text: 'pencil',
  long_text: 'file-text',
  number: 'list',
  date: 'calendar',
  single_choice: 'check-circle',
  multi_choice: 'check',
  yes_no: 'check',
  phone: 'phone',
} as const satisfies Record<FieldType, IconName>;

/** The order roles are named in, and offered in the panel. */
export const ROLES = [
  'owner',
  'doctor',
  'receptionist',
  'assistant',
  'accountant',
] as const satisfies readonly Role[];

export const ROLE_WORD = {
  owner: 'roleOwner',
  doctor: 'roleDoctor',
  receptionist: 'roleReceptionist',
  assistant: 'roleAssistant',
  accountant: 'roleAccountant',
} as const satisfies Record<Role, PatientsKey>;

export const isChoice = (type: FieldType) => type === 'single_choice' || type === 'multi_choice';
/** OD-146 point 3: choices and yes/no are never searchable. */
export const canSearch = (type: FieldType) => !isChoice(type) && type !== 'yes_no';

/** «المالك والمحاسب», «المالك، الطبيب والمحاسب». */
export function roleList(text: PatientText, roles: readonly Role[]): string {
  const words = ROLES.filter((r) => roles.includes(r)).map((r) => text(ROLE_WORD[r]));
  if (words.length <= 1) return words.join('');
  return text('rolesJoin', { list: words.slice(0, -1).join('، '), last: words.at(-1) ?? '' });
}

export function rolesLine(text: PatientText, field: FieldDefinition): string {
  const view = ROLES.every((r) => field.viewRoles.includes(r))
    ? text('viewAll')
    : text('viewSome', { roles: roleList(text, field.viewRoles) });
  const edit =
    field.editRoles.length === 0
      ? text('editNone')
      : text('editSome', { roles: roleList(text, field.editRoles) });
  return `${view} · ${edit}`;
}

/** The second line of a field's row: its type, its flags, who sees and edits it. */
export function fieldDetails(text: PatientText, field: FieldDefinition): RecordListDetail[] {
  const details: RecordListDetail[] = [{ badge: text(TYPE_WORD[field.type]), tone: 'neutral' }];
  if (field.required) details.push({ badge: text('flagRequired'), tone: 'brand' });
  if (field.searchable) {
    details.push({ badge: text('flagSearchable'), tone: 'outline', icon: 'magnifying-glass' });
  }
  if (field.sensitive) details.push({ badge: text('sensitive'), tone: 'warning', icon: 'eye' });
  if (field.print) details.push({ badge: text('flagPrint'), tone: 'outline', icon: 'printer' });
  details.push({ text: rolesLine(text, field) });
  return details;
}

/** Whole days until `at` (at least 0). */
export function daysUntil(at: string, now: number = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(at).getTime() - now) / 86_400_000));
}
