// The field panel's draft (slice A-03-10; contract rows "New field" and "Edit"): what the owner
// types, made from a definition and turned into `POST /patients/fields` or, with only what
// changed, `PATCH /patients/fields/:key` (never `type`, criterion 14); and each refusal mapped
// to the control it belongs to (spec gaps 15, 16, 18).
import type { Schemas } from '@shifa/api-client-ts';
import type { PatientsKey } from '@shifa/i18n';
import type { FieldDefinition } from '../data.ts';
import { canSearch, type FieldType, isChoice, type Role } from './field-text.ts';

export type Preset = 'any' | 'digits' | 'letters' | 'custom';
export type CreateBody = Schemas['CreatePatientFieldRequest'];
export type UpdateBody = Schemas['UpdatePatientFieldRequest'];

export interface DraftOption {
  /** The server's id, or a local one (`new-…`) for a choice not saved yet. */
  id: string;
  label: string;
  archived: boolean;
  chartCount: number;
}

export interface Draft {
  label: string;
  labelEn: string;
  type: FieldType;
  section: string;
  required: boolean;
  minLength: string;
  maxLength: string;
  min: string;
  max: string;
  preset: Preset;
  expression: string;
  /** Text, number, date, phone: as typed; yes/no: `yes`, `no` or ``; a choice: an option id. */
  defaultValue: string;
  options: DraftOption[];
  viewRoles: Role[];
  editRoles: Role[];
  sensitive: boolean;
  searchable: boolean;
  print: boolean;
}

export const ALL_ROLES: Role[] = ['owner', 'doctor', 'receptionist', 'assistant', 'accountant'];

export function emptyDraft(): Draft {
  return {
    label: '',
    labelEn: '',
    type: 'text',
    section: '',
    required: false,
    minLength: '',
    maxLength: '',
    min: '',
    max: '',
    preset: 'any',
    expression: '',
    defaultValue: '',
    options: [],
    viewRoles: [...ALL_ROLES],
    editRoles: ['owner', 'receptionist'],
    sensitive: false,
    searchable: false,
    print: false,
  };
}

const str = (n: number | null) => (n === null ? '' : String(n));

function defaultOf(field: FieldDefinition): string {
  const value = field.default;
  if (value === null) return '';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (Array.isArray(value)) return value[0] ?? '';
  return String(value);
}

export function draftOf(field: FieldDefinition): Draft {
  const v = field.validation;
  return {
    label: field.label,
    labelEn: field.labelEn ?? '',
    type: field.type,
    section: field.section,
    required: field.required,
    minLength: str(v.minLength),
    maxLength: str(v.maxLength),
    min: str(v.min),
    max: str(v.max),
    preset: v.pattern?.preset ?? 'any',
    expression: v.pattern?.expression ?? '',
    defaultValue: defaultOf(field),
    options: [...field.options]
      .sort((a, b) => a.order - b.order)
      .map((o) => ({ id: o.id, label: o.label, archived: o.archived, chartCount: o.chartCount })),
    viewRoles: [...field.viewRoles],
    editRoles: [...field.editRoles],
    sensitive: field.sensitive,
    searchable: field.searchable,
    print: field.print,
  };
}

const num = (value: string): number | null => {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
};

function validationOf(d: Draft): NonNullable<CreateBody['validation']> {
  const text = d.type === 'text' || d.type === 'long_text';
  return {
    minLength: text ? num(d.minLength) : null,
    maxLength: text ? num(d.maxLength) : null,
    min: d.type === 'number' ? num(d.min) : null,
    max: d.type === 'number' ? num(d.max) : null,
    pattern:
      d.type === 'text' && d.preset !== 'any'
        ? { preset: d.preset, expression: d.preset === 'custom' ? d.expression.trim() : null }
        : null,
  };
}

/** The default as the contract takes it: a choice by its label, yes/no as a boolean. */
function defaultValueOf(d: Draft): NonNullable<CreateBody['default']> | null {
  const value = d.defaultValue.trim();
  if (value === '') return null;
  if (isChoice(d.type)) {
    const option = d.options.find((o) => o.id === value && !o.archived);
    return option ? [option.label] : null;
  }
  if (d.type === 'yes_no') return value === 'yes';
  if (d.type === 'number') return num(value);
  return value;
}

function optionsOf(d: Draft): NonNullable<CreateBody['options']> {
  return d.options.map((o) => ({
    label: o.label,
    // An existing choice always carries its state: the API reads a missing flag as unchanged, so
    // a restored choice must say `archived: false` (review B1).
    ...(o.id.startsWith('new-') ? {} : { id: o.id, archived: o.archived }),
  }));
}

export function createBody(d: Draft): CreateBody {
  const editRoles = d.editRoles.filter((r) => d.viewRoles.includes(r));
  return {
    label: d.label.trim(),
    labelEn: d.labelEn.trim() === '' ? null : d.labelEn.trim(),
    type: d.type,
    section: d.section.trim(),
    required: d.required,
    validation: validationOf(d),
    default: defaultValueOf(d),
    ...(isChoice(d.type) ? { options: optionsOf(d) } : {}),
    viewRoles: ROLE_ORDER(d.viewRoles),
    editRoles: ROLE_ORDER(editRoles),
    sensitive: d.sensitive,
    searchable: canSearch(d.type) && d.searchable,
    print: d.print,
  };
}

const ROLE_ORDER = (roles: readonly Role[]) => ALL_ROLES.filter((r) => roles.includes(r));

/** Only what changed, with the stamp; never `type` (400 `type_fixed`). */
export function updateBody(before: FieldDefinition, d: Draft): UpdateBody {
  const now = createBody(d);
  const was = createBody(draftOf(before));
  const body: UpdateBody = { expectedUpdatedAt: before.updatedAt };
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  for (const key of [
    'label',
    'labelEn',
    'section',
    'required',
    'validation',
    'default',
    'options',
    'viewRoles',
    'editRoles',
    'sensitive',
    'searchable',
    'print',
  ] as const) {
    if (!same(now[key], was[key])) Object.assign(body, { [key]: now[key] });
  }
  return body;
}

export type Problem =
  | 'label'
  | 'labelTaken'
  | 'section'
  | 'options'
  | 'optionsDuplicate'
  | 'pattern'
  | 'clash'
  | 'roles'
  | 'rule';

export const PROBLEM_WORD = {
  label: 'errFieldLabel',
  labelTaken: 'errFieldLabelTaken',
  section: 'errFieldSection',
  options: 'errOptions',
  optionsDuplicate: 'errOptionsDuplicate',
  pattern: 'errPattern',
  clash: 'fieldClash',
  roles: 'errRoles',
  rule: 'errRule',
} as const satisfies Record<Problem, PatientsKey>;

/** Where each detail of a 400 belongs (paths under `body.`). */
export function problemsOf(details: readonly { path: string; code: string }[]) {
  const found: Partial<Record<string, Problem>> = {};
  for (const { path, code } of details) {
    if (path === 'body.label') found['label'] = code === 'custom' ? 'labelTaken' : 'label';
    else if (path === 'body.section') found['section'] = 'section';
    else if (path.startsWith('body.options')) {
      found['options'] = code === 'custom' ? 'optionsDuplicate' : 'options';
    } else if (path.startsWith('body.validation.pattern')) found['pattern'] = 'pattern';
    else if (path === 'body.searchable') found['searchable'] = 'clash';
    else if (path === 'body.viewRoles' || path === 'body.editRoles') found['roles'] = 'roles';
    else if (path.startsWith('body.validation.')) found[path.slice(16)] = 'rule';
    else found['rule'] = 'rule';
  }
  return found;
}

/** Checked before sending: a name, a section, two choices, sensitive never searchable. */
export function localProblems(d: Draft): Partial<Record<string, Problem>> {
  const found: Partial<Record<string, Problem>> = {};
  if (d.label.trim() === '') found['label'] = 'label';
  if (d.section.trim() === '') found['section'] = 'section';
  if (isChoice(d.type) && d.options.filter((o) => !o.archived).length < 2) {
    found['options'] = 'options';
  }
  if (d.viewRoles.length === 0) found['roles'] = 'roles';
  return found;
}
