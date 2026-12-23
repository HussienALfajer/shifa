// AlertChip and AlertChipList (slice A-07-10), as the owner approved the sheet on 2026-12-16
// ("Shifa Screens · Clinic web", page "Proposals", A07SheetAlertChip): what a doctor must see
// before anything else about a patient. The kind's icon and word always stand beside the colour;
// critical is the only red; what the patient said and nobody confirmed is dashed and says so.
// There is no way to dismiss one. The list puts the critical ones first and keeps the rest that do
// not fit behind «+N».
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { Popover, PopoverContent, PopoverTrigger } from '../popover/popover.tsx';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';

export type AlertChipKind =
  | 'allergy'
  | 'no_known_allergy'
  | 'allergy_not_recorded'
  | 'chronic'
  | 'anticoagulant'
  | 'pregnancy'
  | 'flagged';
export type AlertChipSeverity = 'critical' | 'warning' | 'info' | 'none';
export type AlertChipSource = 'clinic' | 'self_reported';

export interface AlertChipProps {
  kind: AlertChipKind;
  /** critical: a severe allergy; warning; info; none: a statement about allergies. */
  severity: AlertChipSeverity;
  /** The agent, disease or note («بنسلين»); the two allergy statements need none. */
  label?: string | undefined;
  /** After the label: a reaction, an expected date, who said it. */
  detail?: string | undefined;
  /** self_reported: said by the patient, not confirmed. */
  source?: AlertChipSource | undefined;
  /** A narrow header (the doctor's tablet and phone): the icon and the label; screen readers hear it all. */
  compact?: boolean | undefined;
  /** Makes it a button: opens the history at this item. */
  onSelect?: (() => void) | undefined;
  className?: string | undefined;
}

const ICON: Record<AlertChipKind, IconName> = {
  allergy: 'warning',
  no_known_allergy: 'check-circle',
  allergy_not_recorded: 'warning',
  chronic: 'heart-organ',
  anticoagulant: 'blood-drop',
  pregnancy: 'info',
  flagged: 'info',
};

const WORDS: Record<
  Direction,
  Record<AlertChipKind, string> & {
    severe: string;
    unconfirmed: string;
    list: string;
    more: (count: number) => string;
  }
> = {
  rtl: {
    allergy: 'حساسية',
    no_known_allergy: 'لا حساسية معروفة',
    allergy_not_recorded: 'لم تُسجَّل الحساسية',
    chronic: 'مزمن',
    anticoagulant: 'مضاد تخثر',
    pregnancy: 'حمل',
    flagged: 'ملاحظة',
    severe: 'شديدة',
    unconfirmed: 'قالها المريض، لم تُؤكَّد',
    list: 'تنبيهات المريض',
    more: (count) => `بقية التنبيهات، عددها ${String(count)}`,
  },
  ltr: {
    allergy: 'Allergy',
    no_known_allergy: 'No known allergies',
    allergy_not_recorded: 'Allergies not recorded',
    chronic: 'Chronic',
    anticoagulant: 'Anticoagulant',
    pregnancy: 'Pregnancy',
    flagged: 'Note',
    severe: 'severe',
    unconfirmed: 'said by the patient, not confirmed',
    list: 'Patient alerts',
    more: (count) => `The other alerts, ${String(count)}`,
  },
};

const TONE: Record<AlertChipSeverity, string> = {
  critical: cn('border-alert-critical-border bg-alert-critical-bg text-alert-critical-fg'),
  warning: cn('border-alert-warning-border bg-alert-warning-bg text-alert-warning-fg'),
  info: cn('border-alert-info-border bg-alert-info-bg text-alert-info-fg'),
  none: cn('border-dashed border-border-strong bg-bg-surface text-text-muted'),
};

export function AlertChip({
  kind,
  severity,
  label,
  detail,
  source = 'clinic',
  compact = false,
  onSelect,
  className,
}: AlertChipProps) {
  const words = WORDS[useDirection()];
  const named = label !== undefined && label !== '';
  // «شديدة» is a word, not only the red.
  const extras = [
    ...(kind === 'allergy' && severity === 'critical' ? [words.severe] : []),
    ...(detail === undefined || detail === '' ? [] : [detail]),
    ...(source === 'self_reported' ? [words.unconfirmed] : []),
  ];
  const rest = extras.map((extra) => ` · ${extra}`).join('');
  // A statement («لا حساسية معروفة») is a checked fact: the calm look, a whole border.
  const tone = kind === 'no_known_allergy' ? TONE.info : TONE[severity];
  const box = cn(
    // A long name wraps: a cut one would hide «شديدة» or the start of a drug's name.
    'inline-flex max-w-full items-center rounded-pill border text-start font-ui',
    compact
      ? 'min-h-6 gap-1 px-2 text-caption leading-heading'
      : 'min-h-(--shifa-size-control-sm) gap-2 px-3 py-1 text-data leading-heading in-data-[density=compact]:py-0.5',
    tone,
    source === 'self_reported' && 'border-dashed',
    className,
  );
  const content = (
    <>
      <Icon name={ICON[kind]} className={compact ? 'size-3' : undefined} />
      {compact ? (
        <span className="min-w-0 break-words">
          <span className="sr-only">{named ? `${words[kind]}: ` : ''}</span>
          <span className="font-semibold">{named ? label : words[kind]}</span>
          <span className="sr-only">{rest}</span>
        </span>
      ) : (
        <span className="min-w-0 break-words">
          <span className="font-semibold">{named ? `${words[kind]}:` : words[kind]}</span>
          {named && ` ${label}`}
          {rest !== '' && <span className="text-caption">{rest}</span>}
        </span>
      )}
    </>
  );
  if (onSelect === undefined)
    return (
      <span data-alert={severity} className={box}>
        {content}
      </span>
    );
  return (
    <button
      type="button"
      data-alert={severity}
      onClick={() => {
        onSelect();
      }}
      className={cn(
        box,
        'cursor-pointer hover:border-current focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
      )}
    >
      {content}
    </button>
  );
}

export interface AlertChipListItem
  extends Omit<AlertChipProps, 'compact' | 'className' | 'onSelect'> {
  id: string;
}

export interface AlertChipListProps {
  /** In any order: critical first, then warning, info and none; allergies first in each. */
  alerts: readonly AlertChipListItem[];
  /** How many are shown (4); critical ones and allergies are always shown, whatever the number. */
  max?: number | undefined;
  compact?: boolean | undefined;
  /** What the list is («تنبيهات المريض»). */
  'aria-label'?: string | undefined;
  onSelect?: ((id: string) => void) | undefined;
  className?: string | undefined;
}

const ORDER: Record<AlertChipSeverity, number> = { critical: 0, warning: 1, info: 2, none: 3 };

/** What allergies are known, or that nobody asked: never behind «+N», as a critical alert. */
const ABOUT_ALLERGY: ReadonlySet<AlertChipKind> = new Set([
  'allergy',
  'no_known_allergy',
  'allergy_not_recorded',
]);
const isPinned = ({ kind, severity }: AlertChipListItem) =>
  severity === 'critical' || ABOUT_ALLERGY.has(kind);
/** By severity, allergies first in each. */
const rankOf = ({ kind, severity }: AlertChipListItem) =>
  ORDER[severity] * 2 + (ABOUT_ALLERGY.has(kind) ? 0 : 1);

export function AlertChipList({
  alerts,
  max = 4,
  compact = false,
  'aria-label': ariaLabel,
  onSelect,
  className,
}: AlertChipListProps) {
  const words = WORDS[useDirection()];
  if (alerts.length === 0) return null;
  const sorted = [...alerts].sort((a, b) => rankOf(a) - rankOf(b));
  const pinned = sorted.filter(isPinned).length;
  const room = Math.max(max - pinned, 0);
  const others = sorted.filter((alert) => !isPinned(alert));
  const rest = others.slice(room);
  const shown = sorted.filter((alert) => !rest.includes(alert));
  const chip = ({ id, ...alert }: AlertChipListItem, small: boolean): ReactNode => (
    <li key={id} className="flex max-w-full min-w-0">
      <AlertChip
        {...alert}
        compact={small}
        {...(onSelect === undefined
          ? {}
          : {
              onSelect: () => {
                onSelect(id);
              },
            })}
      />
    </li>
  );
  return (
    <ul
      aria-label={ariaLabel ?? words.list}
      className={cn('m-0 flex list-none flex-wrap items-center gap-2 p-0', className)}
    >
      {shown.map((alert) => chip(alert, compact))}
      {rest.length > 0 && (
        <li className="flex">
          <Popover>
            <PopoverTrigger
              variant="ghost"
              className="min-h-(--shifa-size-control-sm) px-3 text-200 leading-heading"
            >
              <bdi dir="ltr" aria-hidden="true">{`+${String(rest.length)}`}</bdi>
              <span className="sr-only">{words.more(rest.length)}</span>
            </PopoverTrigger>
            <PopoverContent title={ariaLabel ?? words.list}>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {rest.map((alert) => chip(alert, false))}
              </ul>
            </PopoverContent>
          </Popover>
        </li>
      )}
    </ul>
  );
}
