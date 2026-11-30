// The pieces of «حقول ملف المريض» (slice A-03-10; `A03Fields`): the active fields grouped by
// section, a meter (used of the limit), a section's card, and an archived field's row with the
// days until it is purged and the charts holding its values (improvement 8).
import { Card, CardBody, cn, type RecordListItem } from '@shifa/ui';
import type { ReactNode } from 'react';
import type { FieldDefinition } from '../data.ts';
import { shortDate } from '../format.ts';
import { type PatientText, usePatientText } from '../text.ts';
import { daysUntil, TYPE_ICON, TYPE_WORD } from './field-text.ts';

export interface Section {
  title: string;
  fields: FieldDefinition[];
}

/** Active fields by section, in the order the list gives them, each section by `order`. */
export function sectionsOf(fields: readonly FieldDefinition[]): Section[] {
  const sections: Section[] = [];
  for (const f of fields) {
    if (f.state !== 'active') continue;
    let section = sections.find((s) => s.title === f.section);
    if (!section) {
      section = { title: f.section, fields: [] };
      sections.push(section);
    }
    section.fields.push(f);
  }
  for (const s of sections) s.fields.sort((a, b) => a.order - b.order);
  return sections;
}

export function Meter({
  label,
  used,
  max,
  note,
}: {
  label: string;
  used: number;
  max: number;
  note: string;
}) {
  const text = usePatientText();
  const words = text('meterUse', { used, max });
  const full = used >= max;
  const share = max > 0 ? Math.min(1, used / max) : 1;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-data">{label}</span>
        <strong className="text-data tabular-nums">{words}</strong>
      </div>
      <div
        role="img"
        aria-label={`${label}: ${words}`}
        className="h-(--shifa-space-2) overflow-hidden rounded-full border border-border-default bg-bg-surface-raised"
      >
        <span
          className={cn(
            'block h-full rounded-full',
            full ? 'bg-status-warning-solid' : 'bg-brand-primary',
          )}
          style={{ width: `${String(Math.round(share * 100))}%` }}
        />
      </div>
      <span className="text-caption leading-body text-text-muted">{note}</span>
    </div>
  );
}

export function SectionCard({
  title,
  line,
  children,
}: {
  title: string;
  line: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardBody>
        <div className="flex flex-col gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="m-0 text-heading-sm leading-heading font-semibold">{title}</h2>
            <p className="m-0 text-data leading-body text-text-muted">{line}</p>
          </div>
          {children}
        </div>
      </CardBody>
    </Card>
  );
}

export function archivedItem(
  text: PatientText,
  f: FieldDefinition,
  onRestore: (() => void) | null,
): RecordListItem {
  return {
    id: f.key,
    title: f.label,
    icon: TYPE_ICON[f.type],
    dim: true,
    details: [
      { badge: text(TYPE_WORD[f.type]), tone: 'neutral' },
      {
        text: text('archivedFieldLine', {
          date: shortDate(f.archivedAt ?? f.updatedAt),
          days: text('daysCount', { count: daysUntil(f.purgeAt ?? f.updatedAt) }),
          charts: text('chartsCount', { count: f.chartCount }),
        }),
      },
    ],
    ...(onRestore ? { action: { label: text('restoreField'), onClick: onRestore } } : {}),
  };
}
