// The pieces every report's form is made of (slice A-08-07; `A08Report`): a row of chips under its
// words, a field with Shifa's wording for it, and to whom the doctor wrote last.

import { reportDefinition } from '@shifa/clinical-templates/report';
import type { ReportsKey } from '@shifa/i18n';
import {
  Button,
  Input,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Textarea,
  ToggleChip,
} from '@shifa/ui';
import { type ReactNode, useId } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { insertPhrase } from '../visit/insert.ts';
import { useAddressees, useWording } from './data.ts';
import {
  type Answers,
  hasPart,
  partOf,
  type ReportPageData,
  type TakePart,
  togglePart,
} from './model.ts';
import type { ReportView } from './report-saver.ts';
import { useReportText } from './text.ts';

export interface FormProps {
  tenantId: string;
  read: ReportPageData;
  view: ReportView;
  /** Nothing more is taken: it is being issued, or was refused for good. */
  locked: boolean;
  set: (fields: Answers) => void;
}

export function Chips({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-2">
      <span id={id} className="text-caption leading-body text-text-muted">
        {label}
      </span>
      {children}
    </div>
  );
}

const lengthOf = ({ draft }: ReportView, linkId: string) =>
  reportDefinition(draft.template).sections.find((s) => s.linkId === linkId)?.maxLength ?? 0;

function Wording({
  tenantId,
  view,
  linkId,
  label,
  locked,
  set,
}: Omit<FormProps, 'read'> & { linkId: string; label: string }) {
  const text = useReportText();
  const read = useWording(tenantId, view.draft.kind);
  const items = (read.data ?? []).filter((i) => i.field === linkId);
  if (items.length === 0) return null;
  const now = view.answers[linkId] ?? '';
  const line = reportDefinition(view.draft.template).sections.some(
    (s) => s.linkId === linkId && s.type === 'line',
  );
  const added = (words: string) =>
    line
      ? words
      : (insertPhrase(now, { start: now.length, end: now.length }, words, lengthOf(view, linkId))
          ?.text ?? null);
  return (
    <span>
      <Menu
        onAction={(id) => {
          const words = items.find((i) => i.id === id)?.text;
          const next = words === undefined ? null : added(words);
          if (next !== null) set({ [linkId]: next });
        }}
      >
        <MenuTrigger
          variant="ghost"
          size="sm"
          icon="pencil"
          disabled={locked}
          aria-label={text('wordingFor', { field: label })}
        >
          {text('wording')}
        </MenuTrigger>
        <MenuContent>
          {items.map((item) => (
            <MenuItem key={item.id} value={item.id} disabled={added(item.text) === null}>
              {item.text}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    </span>
  );
}

/** Paragraphs, with the counter of their length and the wording for them. */
export function LongField({
  linkId,
  label,
  rows = 3,
  required = false,
  error,
  ...form
}: FormProps & {
  linkId: string;
  label: string;
  rows?: number;
  required?: boolean;
  error?: string | undefined;
}) {
  const { view, locked, set } = form;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Textarea
        label={label}
        dir="auto"
        rows={rows}
        required={required}
        disabled={locked}
        value={view.answers[linkId] ?? ''}
        maxLength={lengthOf(view, linkId)}
        error={error}
        onValueChange={(value) => {
          set({ [linkId]: value });
        }}
      />
      <Wording {...form} linkId={linkId} label={label} />
    </div>
  );
}

const RECENT = {
  sick_leave: 'recentEmployer',
  medical_report: 'recentReport',
  referral: 'recentReferral',
} as const satisfies Record<ReportView['draft']['kind'], ReportsKey>;

/** One line, and those the doctor's last papers of this kind were addressed to. */
export function AddresseeField({
  linkId,
  label,
  required = false,
  ...form
}: FormProps & { linkId: string; label: string; required?: boolean }) {
  const text = useReportText();
  const { tenantId, view, locked, set } = form;
  const recent = useAddressees(tenantId, view.draft.kind);
  const now = view.answers[linkId] ?? '';
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Input
        label={label}
        dir="auto"
        required={required}
        disabled={locked}
        value={now}
        maxLength={lengthOf(view, linkId)}
        onValueChange={(value) => {
          set({ [linkId]: value });
        }}
      />
      {(recent.data ?? []).length > 0 && (
        <Chips label={text(RECENT[view.draft.kind])}>
          {recent.data?.map((name) => (
            <ToggleChip
              key={name}
              pressed={now.trim() === name}
              disabled={locked}
              onClick={() => {
                set({ [linkId]: name });
              }}
            >
              <bdi>{name}</bdi>
            </ToggleChip>
          ))}
        </Chips>
      )}
      <Wording {...form} linkId={linkId} label={label} />
    </div>
  );
}

const PART_WORD = {
  history: 'takeHistory',
  findings: 'takeFindings',
  diagnosis: 'takeDiagnosis',
  recommendation: 'takeRecommendation',
} as const satisfies Record<TakePart, ReportsKey>;

/** «خذ من زيارة اليوم»: what the record has, put into the field each part is for. */
export function TakeChips({
  fields,
  read,
  view,
  locked,
  set,
}: FormProps & { fields: readonly { part: TakePart; linkId: string }[] }) {
  const text = useReportText();
  const { visit, prefill } = view.draft;
  const found = fields
    .map((f) => ({ ...f, words: partOf(prefill, f.part) }))
    .filter((f) => f.words !== '');
  if (found.length === 0) return null;
  const label =
    visit === null
      ? text('takeChart')
      : visit.day === read.page.issuedOn
        ? text('takeToday')
        : text('takeFrom', { date: fullDate(visit.day) });
  return (
    <Chips label={label}>
      {found.map(({ part, linkId, words }) => {
        const now = view.answers[linkId] ?? '';
        const next = togglePart(now, words);
        return (
          <ToggleChip
            key={part}
            pressed={hasPart(now, words)}
            disabled={locked || next.length > lengthOf(view, linkId)}
            onClick={() => {
              set({ [linkId]: next });
            }}
          >
            {text(PART_WORD[part])}
          </ToggleChip>
        );
      })}
    </Chips>
  );
}

/** Beside a field that says other than the chart: what the chart has now, and taking it. */
export function ChartNow({
  words,
  locked,
  onTake,
}: {
  words: string;
  locked: boolean;
  onTake: () => void;
}) {
  const text = useReportText();
  return (
    <div className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
      <span className="min-w-0 break-words">{text('chartNow', { words })}</span>
      <Button variant="ghost" size="sm" disabled={locked} onClick={onTake}>
        {text('takeFromChart')}
      </Button>
    </div>
  );
}
