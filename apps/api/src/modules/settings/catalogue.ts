// The setting catalogue (A-02 criterion 8, PLT-22): every setting the API knows, declared here in
// code (key, schema, default, the clinic scopes that may override it, lockable, sensitivity), like
// the permission, entitlement and flag catalogues. The database only holds values. Checked when the
// catalogue is built (a malformed or doubled key, an unknown scope, a default the schema refuses)
// and at start-up against the stored platform values (main.ts). Later specs add their keys here.
import {
  CLINICAL_SETTING_RULES,
  IdleMinutes,
  QueueTicketLabel,
  QueueTicketWidth,
  type SettingSource,
  type SettingValue,
} from '@shifa/contracts';
import { z } from 'zod';

/** Every scope a value can come from, nearest last (PLT-22). */
export const SETTING_SCOPES = [
  'platform',
  'plan',
  'specialty_pack',
  'organization',
  'branch',
  'practitioner',
  'user',
] as const satisfies readonly Exclude<SettingSource, 'default'>[];
export type SettingScope = (typeof SETTING_SCOPES)[number];

export interface SettingDefinition {
  readonly key: string;
  /** For developers (the screens label settings through i18n by key). */
  readonly description: string;
  /** What a value must satisfy, on every write and every read (its JSON Schema is derived). */
  readonly schema: z.ZodType<SettingValue>;
  /** The value when no scope holds a valid one. */
  readonly defaultValue: SettingValue;
  /** The scopes a value may be written at by the clinic (or by migrations for platform and plan). */
  readonly overridableBy: readonly SettingScope[];
  /** The super admin may set and lock it for a clinic («قفل بقيمة», criterion 9). */
  readonly lockable: boolean;
  /** `sensitive`: its values never reach the audit log. */
  readonly sensitivity: 'normal' | 'sensitive';
}

/** The clinic's idle sign-out (A-01a criterion 9, OD-77), the first key (criterion 10). */
export const IDLE_MINUTES_KEY = 'session.idle_minutes';

/**
 * "My patients only" (spec A-03 criterion 11, OD-140; slice A-03-07): a doctor who is not an
 * owner sees only the charts listing them.
 */
export const MY_PATIENTS_ONLY_KEY = 'patients.my_patients_only';

/** A branch's ticket width in millimetres (spec A-05 criterion 29; slice A-05-03). */
export const QUEUE_TICKET_WIDTH_KEY = 'queue.ticket_width';

/** What a branch's tickets and screens name: the doctor and the room, or the room only. */
export const QUEUE_TICKET_LABEL_KEY = 'queue.ticket_label';

/**
 * Billing (spec A-06 criteria 2–4, 7, 8, 12, 24, 52; slice A-06-02), each the clinic's
 * (organization): the base currency (changed only through `POST /billing/settings/base`, before
 * the first posting), «عرض بالليرة السورية», the stale-rate hours, the rate-change confirmation
 * limit, the override maximum (at most 10%), the discount limit, the close threshold in cash units,
 * how many days a dental offer holds (B-02-02),
 * and the cash unit of each currency (a decimal string in major units).
 */
export const BILLING_KEYS = {
  base: 'billing.base_currency',
  sypDisplay: 'billing.syp_display',
  staleHours: 'billing.stale_hours',
  confirmChangePct: 'billing.confirm_change_pct',
  overrideMaxPct: 'billing.override_max_pct',
  discountLimitPct: 'billing.discount_limit_pct',
  closeThresholdUnits: 'billing.close_threshold_units',
  offerDays: 'billing.offer_days',
  cashUnitSyp: 'billing.cash_unit.syp',
  cashUnitTry: 'billing.cash_unit.try',
  cashUnitUsd: 'billing.cash_unit.usd',
} as const;

/** The hours after which a draft visit waits in «بانتظار التوقيع» (A-07 criterion 21; A-07-03). */
export const UNSIGNED_AFTER_HOURS_KEY = 'clinical.unsigned_after_hours';

const PERCENT = z.string().regex(/^(0|[1-9]\d{0,2})(\.\d{1,2})?$/);
const CASH_UNIT = z.string().regex(/^(0|[1-9]\d{0,3})(\.\d{1,2})?$/);

function billingSetting(
  key: string,
  description: string,
  schema: z.ZodType<SettingValue>,
  defaultValue: SettingValue,
): SettingDefinition {
  return {
    key,
    description,
    schema,
    defaultValue,
    overridableBy: ['organization'],
    lockable: false,
    sensitivity: 'normal',
  };
}

const BILLING_SETTINGS: readonly SettingDefinition[] = [
  billingSetting(
    BILLING_KEYS.base,
    'the clinic’s base currency',
    z.enum(['SYP', 'TRY', 'USD']),
    'USD',
  ),
  billingSetting(
    BILLING_KEYS.sypDisplay,
    'show prices and receipts in SYP first',
    z.boolean(),
    false,
  ),
  billingSetting(
    BILLING_KEYS.staleHours,
    'a rate older than this many hours is stale',
    z.int().min(1).max(24),
    8,
  ),
  billingSetting(
    BILLING_KEYS.confirmChangePct,
    'a rate change above this percent asks for a reason',
    PERCENT,
    '10',
  ),
  billingSetting(
    BILLING_KEYS.overrideMaxPct,
    'the most a payment’s rate may differ, percent (≤ 10)',
    PERCENT,
    '3',
  ),
  billingSetting(
    BILLING_KEYS.discountLimitPct,
    'a discount above this percent needs the permission',
    PERCENT,
    '10',
  ),
  billingSetting(
    BILLING_KEYS.closeThresholdUnits,
    'a close difference above this many cash units needs approval',
    z.int().min(0).max(100),
    2,
  ),
  billingSetting(
    BILLING_KEYS.offerDays,
    'how many days a dental offer holds when nothing else is said',
    z.int().min(1).max(365),
    30,
  ),
  billingSetting(BILLING_KEYS.cashUnitSyp, 'the SYP cash unit in pounds', CASH_UNIT, '10'),
  billingSetting(BILLING_KEYS.cashUnitTry, 'the TRY cash unit in lira', CASH_UNIT, '5'),
  billingSetting(BILLING_KEYS.cashUnitUsd, 'the USD cash unit in dollars', CASH_UNIT, '1'),
];

export const PRODUCTION_SETTINGS: readonly SettingDefinition[] = [
  {
    key: IDLE_MINUTES_KEY,
    description: 'automatic sign-out after this many idle minutes (15, 30 or 60)',
    schema: IdleMinutes,
    defaultValue: 30,
    overridableBy: ['organization'],
    lockable: true,
    sensitivity: 'normal',
  },
  {
    key: MY_PATIENTS_ONLY_KEY,
    description: 'doctors who are not owners see only the charts that list them',
    schema: z.boolean(),
    defaultValue: false,
    overridableBy: ['organization'],
    lockable: true,
    sensitivity: 'normal',
  },
  {
    key: QUEUE_TICKET_WIDTH_KEY,
    description: 'the branch’s queue ticket paper width in millimetres (58 or 80)',
    schema: QueueTicketWidth,
    defaultValue: '80',
    overridableBy: ['branch'],
    lockable: false,
    sensitivity: 'normal',
  },
  {
    key: QUEUE_TICKET_LABEL_KEY,
    description: 'what the branch’s tickets and screens name: the doctor and room, or the room',
    schema: QueueTicketLabel,
    defaultValue: 'doctor_and_room',
    overridableBy: ['branch'],
    lockable: false,
    sensitivity: 'normal',
  },
  ...BILLING_SETTINGS,
  {
    key: UNSIGNED_AFTER_HOURS_KEY,
    description: 'a draft visit older than this many hours counts as waiting for its signature',
    schema: z
      .int()
      .min(CLINICAL_SETTING_RULES.unsignedHoursMin)
      .max(CLINICAL_SETTING_RULES.unsignedHoursMax),
    defaultValue: 24,
    overridableBy: ['organization'],
    lockable: false,
    sensitivity: 'normal',
  },
];

/** Injection token of the SettingCatalogue. */
export const SETTING_CATALOGUE = Symbol('SETTING_CATALOGUE');

const KEY = /^[a-z][a-z_]*(\.[a-z][a-z_]*)+$/;
/** A key goes into its audit row, whose values are at most 36 characters. */
const KEY_MAX = 36;

export class InvalidSettingError extends Error {
  override name = 'InvalidSettingError';
}

export class SettingCatalogue {
  readonly #definitions = new Map<string, SettingDefinition>();
  readonly #jsonSchemas = new Map<string, Record<string, unknown>>();

  constructor(definitions: readonly SettingDefinition[]) {
    for (const definition of definitions) {
      const { key } = definition;
      if (!KEY.test(key) || key.length > KEY_MAX) {
        throw new InvalidSettingError(`malformed setting key: ${key}`);
      }
      if (this.#definitions.has(key)) {
        throw new InvalidSettingError(`setting key listed twice: ${key}`);
      }
      const unknown = definition.overridableBy.filter(
        (s) => !(SETTING_SCOPES as readonly string[]).includes(s),
      );
      if (unknown.length > 0) {
        throw new InvalidSettingError(`setting ${key}: unknown scope ${unknown.join(', ')}`);
      }
      if (!definition.schema.safeParse(definition.defaultValue).success) {
        throw new InvalidSettingError(`setting ${key}: its default does not match its schema`);
      }
      this.#definitions.set(key, definition);
      this.#jsonSchemas.set(key, jsonSchemaOf(definition.schema));
    }
  }

  has(key: string): boolean {
    return this.#definitions.has(key);
  }

  /** The key's definition; throws for a key outside the catalogue. */
  get(key: string): SettingDefinition {
    const definition = this.#definitions.get(key);
    if (!definition) throw new InvalidSettingError(`unknown setting key: ${key}`);
    return definition;
  }

  /** In declaration order (the order the settings tab shows them in). */
  definitions(): SettingDefinition[] {
    return [...this.#definitions.values()];
  }

  /** The key's JSON Schema, derived from its zod schema (criterion 8). */
  jsonSchema(key: string): Record<string, unknown> {
    this.get(key);
    return this.#jsonSchemas.get(key) ?? {};
  }

  /** The allowed values when the schema is an enum (the lock dialog's Select); otherwise null. */
  choices(key: string): SettingValue[] | null {
    const schema = this.jsonSchema(key);
    const values = Array.isArray(schema['enum'])
      ? (schema['enum'] as unknown[])
      : 'const' in schema
        ? [schema['const']]
        : null;
    if (!values) return null;
    return values.filter(
      (v): v is SettingValue =>
        typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean',
    );
  }
}

/**
 * The schema's JSON Schema, with a named schema (`.meta({ id })`, which zod moves into `$defs`)
 * inlined at the top, so `enum` and `type` are read where a client expects them.
 */
function jsonSchemaOf(schema: z.ZodType): Record<string, unknown> {
  const out = z.toJSONSchema(schema, { unrepresentable: 'any' }) as Record<string, unknown>;
  const ref = typeof out['$ref'] === 'string' ? /^#\/\$defs\/(.+)$/.exec(out['$ref']) : null;
  const defs = out['$defs'] as Record<string, Record<string, unknown>> | undefined;
  const named = ref?.[1] ? defs?.[ref[1]] : undefined;
  if (!named) return out;
  const rest = Object.fromEntries(
    Object.entries(out).filter(([k]) => k !== '$ref' && k !== '$defs'),
  );
  return { ...rest, ...named };
}

/** Stops the start when stored platform values name a key the catalogue does not declare. */
export function assertSettingKeysKnown(catalogue: SettingCatalogue, keys: readonly string[]): void {
  const unknown = keys.filter((k) => !catalogue.has(k));
  if (unknown.length > 0) {
    throw new InvalidSettingError(
      `stored setting keys not declared in code: ${unknown.join(', ')}`,
    );
  }
}
