// GroupedPicker (slice A-07-10), as the owner approved the sheet on 2026-12-16 ("Shifa Screens ·
// Clinic web", page "Proposals", A07SheetDecimal; its place is A07DiagnosisPicker): one search over
// titled groups of options (a doctor's own diagnoses, the clinic's, ICD-10), each group in a
// bordered box; an option has its name with the matched part in bold, a second line (code, Latin
// name, note) and badges; a free-text row comes last. The caller searches and gives the groups;
// the screen puts the picker in a Dialog, full screen on a phone. Behaviour from UI SDK's Command:
// focus stays in the field, the arrows move the active option across the groups, Enter picks it.
import {
  Command,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from '@ui-sdk/react/command';
import { type KeyboardEvent, type ReactNode, useState } from 'react';
import { Badge, type BadgeTone } from '../badge/badge.tsx';
import { resultsAnnouncement } from '../combobox/combobox.tsx';
import { EmptyState } from '../empty-state/empty-state.tsx';
import { FIELD_BOX, FieldShell } from '../field/field-shell.tsx';
import { Icon, type IconName } from '../icons/icon.tsx';
import { CONTROL_TEXT } from '../input/input.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';
import { SkeletonGroup, SkeletonText } from '../skeleton/skeleton.tsx';

export interface GroupedPickerBadge {
  label: string;
  tone?: BadgeTone | undefined;
  icon?: IconName | undefined;
}

export interface GroupedPickerOption {
  /** Unique inside its group; the same value may stand in two groups. */
  value: string;
  label: string;
  /** The matched parts of `label`, as ranges of its characters; drawn bold, never by colour. */
  match?: readonly { start: number; end: number }[] | undefined;
  /** A code (`J02.9`), left to right in its own chip. */
  code?: string | undefined;
  /** The Latin name, left to right. */
  latin?: string | undefined;
  /** A short note on the second line. */
  note?: string | undefined;
  badges?: readonly GroupedPickerBadge[] | undefined;
  disabled?: boolean | undefined;
  /** Why it cannot be picked; shown on the second line. */
  disabledReason?: string | undefined;
}

export interface GroupedPickerGroup {
  id: string;
  title: string;
  options: readonly GroupedPickerOption[];
}

export interface GroupedPickerProps {
  /** The search field's label. */
  label: string;
  placeholder?: string | undefined;
  hint?: ReactNode | undefined;
  query?: string | undefined;
  defaultQuery?: string | undefined;
  /** Runs on each change; the caller searches and passes the new `groups`. */
  onQueryChange?: ((query: string) => void) | undefined;
  /** In the order shown; a group without options is left out. */
  groups: readonly GroupedPickerGroup[];
  onSelect: (value: string, groupId: string) => void;
  /** The last row: what was typed, kept as free text. Never active by itself. */
  freeText?: { label: string; description?: string | undefined; onSelect: () => void } | undefined;
  /**
   * Searching: a skeleton in place of the options, and nothing to pick. Set it in the same update
   * as the new query, until `groups` answers that query: Enter picks the first option given.
   */
  loading?: boolean | undefined;
  loadingLabel?: string | undefined;
  /** In place of «لا نتيجة» when a search finds nothing; null shows nothing (offline: no search ran). */
  emptyState?: ReactNode;
  /** A Callout between the field and the list (offline: free text only). */
  notice?: ReactNode;
  className?: string | undefined;
}

const FREE = 'free-text';
const keyOf = (groupId: string, value: string) => `option:${groupId}:${value}`;

const ROW = cn(
  'group/option flex min-h-(--shifa-size-row) cursor-pointer select-none items-center gap-3 px-4 py-2',
  'text-data leading-heading text-text-default hover:bg-selection-subtle data-highlighted:bg-selection-default',
  'data-disabled:cursor-not-allowed data-disabled:bg-bg-surface-raised data-disabled:text-text-muted',
  'in-data-[density=compact]:px-3 in-data-[density=compact]:py-1',
);

function marked(label: string, match: GroupedPickerOption['match'] = []): ReactNode {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const { start, end } of [...match].sort((a, b) => a.start - b.start)) {
    if (start < at || end <= start) continue;
    parts.push(
      label.slice(at, start),
      <strong key={start} className="font-bold">
        {label.slice(start, end)}
      </strong>,
    );
    at = end;
  }
  return [...parts, label.slice(at)];
}

function OptionText({ option }: { option: GroupedPickerOption }) {
  const { code, latin, note, disabled, disabledReason, badges = [] } = option;
  const second = disabled === true && disabledReason !== undefined ? disabledReason : note;
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={option.match === undefined ? 'font-medium' : 'font-normal'}>
          {marked(option.label, option.match)}
        </span>
        {(code ?? latin ?? second) !== undefined && (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption leading-heading text-text-muted">
            {code !== undefined && (
              <bdi
                dir="ltr"
                className="rounded-mark border border-border-default bg-bg-surface-raised px-1 font-code"
              >
                {code}
              </bdi>
            )}
            {latin !== undefined && <bdi dir="ltr">{latin}</bdi>}
            {second !== undefined && <span>{second}</span>}
          </span>
        )}
      </span>
      {badges.length > 0 && (
        <span className="flex shrink-0 flex-wrap items-center justify-end gap-1">
          {badges.map((badge) => (
            <Badge
              key={badge.label}
              {...(badge.tone === undefined ? {} : { tone: badge.tone })}
              {...(badge.icon === undefined ? {} : { icon: badge.icon })}
              // The active row has the brand badge's own fill: an edge keeps the pill in sight.
              className="group-data-highlighted/option:border-border-strong"
            >
              {badge.label}
            </Badge>
          ))}
        </span>
      )}
    </>
  );
}

const WORDS = {
  rtl: {
    loading: 'جارٍ البحث',
    empty: 'لا نتيجة',
    other: 'جرّب اسمًا آخر.',
    otherFree: 'جرّب اسمًا آخر أو أضفه نصًا حرًا.',
  },
  ltr: {
    loading: 'Searching',
    empty: 'No results',
    other: 'Try another name.',
    otherFree: 'Try another name, or add it as free text.',
  },
} as const;

export function GroupedPicker({
  label,
  placeholder,
  hint,
  query: queryProp,
  defaultQuery = '',
  onQueryChange,
  groups,
  onSelect,
  freeText,
  loading = false,
  loadingLabel,
  emptyState,
  notice,
  className,
}: GroupedPickerProps) {
  const dir = useDirection();
  const words = WORDS[dir];
  const [ownQuery, setOwnQuery] = useState(defaultQuery);
  const query = queryProp ?? ownQuery;
  // The option the arrows reached, for the search it was reached in: a new search starts again.
  const [reached, setReached] = useState<{ key: string | null; query: string } | null>(null);

  const shown = loading ? [] : groups.filter((group) => group.options.length > 0);
  const options = shown.flatMap((group) =>
    group.options.map((option) => ({ group, option, key: keyOf(group.id, option.value) })),
  );
  const enabled = options.filter(({ option }) => option.disabled !== true).map(({ key }) => key);
  const free = loading ? undefined : freeText;
  const stops = free === undefined ? enabled : [...enabled, FREE];
  const searched = query.trim() !== '';
  const kept = reached?.query === query ? reached.key : null;
  // After a search Enter picks the best match; the free-text row is never picked by accident.
  const active =
    kept !== null && stops.includes(kept) ? kept : searched ? (enabled[0] ?? null) : null;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== 'Home' && event.key !== 'End') return;
    const key = event.key === 'Home' ? stops[0] : stops.at(-1);
    if (key === undefined) return;
    event.preventDefault();
    setReached({ key, query });
  };

  const empty = searched && !loading && options.length === 0;
  return (
    <Command
      query={query}
      onQueryChange={(next: string) => {
        setOwnQuery(next);
        onQueryChange?.(next);
      }}
      value={active}
      onValueChange={(key: string | null) => {
        if (key !== null) setReached({ key, query });
      }}
      // The caller searched already (the server folds Arabic): every option given is shown.
      filter={false}
      announcement={() => null}
      onAction={(key: string) => {
        if (key === FREE) {
          free?.onSelect();
          return;
        }
        const hit = options.find((entry) => entry.key === key);
        if (hit !== undefined) onSelect(hit.option.value, hit.group.id);
      }}
      className={cn('flex min-h-0 flex-col gap-4 font-ui text-text-default', className)}
    >
      <FieldShell label={label} hint={hint} className="shrink-0">
        <div data-focus-ring="" className={cn(FIELD_BOX, 'px-3')}>
          <Icon name="magnifying-glass" />
          <CommandInput
            autoComplete="off"
            onKeyDown={onKeyDown}
            {...(placeholder === undefined ? {} : { placeholder })}
            className={CONTROL_TEXT}
          />
        </div>
      </FieldShell>
      {notice}
      <span role="status" className="sr-only">
        {searched && !loading && !(empty && emptyState === null)
          ? resultsAnnouncement(options.length, dir)
          : ''}
      </span>
      {loading && (
        <SkeletonGroup label={loadingLabel ?? words.loading}>
          <SkeletonText lines={3} />
        </SkeletonGroup>
      )}
      {empty &&
        (emptyState === undefined ? (
          <EmptyState
            icon="magnifying-glass"
            title={words.empty}
            description={free === undefined ? words.other : words.otherFree}
          />
        ) : (
          emptyState
        ))}
      <CommandList className="flex min-h-0 flex-col gap-4 overflow-y-auto empty:hidden">
        {shown.map((group) => (
          <CommandGroup key={group.id} className="flex shrink-0 flex-col gap-2">
            <CommandGroupLabel className="text-caption font-semibold leading-heading text-text-muted">
              {group.title}
            </CommandGroupLabel>
            <div className="overflow-hidden rounded-control border border-border-default bg-bg-surface">
              {group.options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={keyOf(group.id, option.value)}
                  label={option.label}
                  {...(option.disabled === true ? { disabled: true } : {})}
                  className={cn(ROW, 'border-t border-border-default first:border-t-0')}
                >
                  <OptionText option={option} />
                </CommandItem>
              ))}
            </div>
          </CommandGroup>
        ))}
        {free !== undefined && (
          <CommandItem
            key={FREE}
            value={FREE}
            label={free.label}
            className={cn(
              ROW,
              'shrink-0 rounded-control border border-dashed border-border-strong bg-bg-surface',
            )}
          >
            <Icon name="plus" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-medium">{free.label}</span>
              {free.description !== undefined && (
                <span className="text-caption leading-heading text-text-muted">
                  {free.description}
                </span>
              )}
            </span>
          </CommandItem>
        )}
      </CommandList>
    </Command>
  );
}
