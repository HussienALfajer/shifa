// The chart's cards (slice A-03-09; `A03Chart`): «العائلة» with «إضافة فرد من العائلة», «الأطباء
// المعالجون» («غير نشط» kept, criterion 10), «حقول العيادة» by section («—» when empty, «حساس»
// marked) and the owner's «من فتح هذا الملف» (the last five, «الدعم الفني» marked, criteria 19,
// 33). Later specs add their cards to the same frame (CLN-01: alerts, visits, appointments).
import {
  Button,
  Card,
  CardBody,
  cn,
  DataTable,
  type DataTableColumn,
  DescriptionList,
  type DescriptionListSection,
  EmptyState,
  RecordList,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { ROLE_TEXT } from '../../chooser/chooser-text.ts';
import { useText } from '../../text.ts';
import type { ChartField, ChartReadPage, PatientChart } from '../data.ts';
import { clock, nationalPhone, shortDate } from '../format.ts';
import {
  ageText,
  type PatientText,
  RELATION_OF_HOLDER,
  RELATION_WORD,
  usePatientText,
} from '../text.ts';

export function ChartCard({
  title,
  description,
  action,
  muted,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  muted?: boolean;
  children: ReactNode;
}) {
  return (
    // Muted (archived, read-only) on the raised surface, never faded: text keeps its contrast.
    <Card className={cn(muted && 'bg-bg-surface-raised')}>
      <CardBody>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h2 className="m-0 text-heading-sm leading-heading font-semibold">{title}</h2>
              {description !== undefined && (
                <p className="m-0 text-data leading-body text-text-muted">{description}</p>
              )}
            </div>
            {action}
          </div>
          {children}
        </div>
      </CardBody>
    </Card>
  );
}

export function FamilyCard({
  chart,
  onAdd,
  onOpen,
  muted,
}: {
  chart: PatientChart;
  onAdd: (() => void) | null;
  onOpen: (id: string) => void;
  muted: boolean;
}) {
  const text = usePatientText();
  const phone = <bdi dir="ltr">{nationalPhone(chart.contactPhone)}</bdi>;
  return (
    <ChartCard
      title={text('familyCard')}
      muted={muted}
      description={
        <>
          {text('onPhone')} {phone}
          {chart.relation !== null && ` · ${text(RELATION_OF_HOLDER[chart.relation])}`}
        </>
      }
      action={
        onAdd && (
          <Button variant="secondary" size="sm" startIcon="plus" onClick={onAdd}>
            {text('addFamilyMember')}
          </Button>
        )
      }
    >
      {chart.family.length > 0 ? (
        <RecordList
          aria-label={text('familyCard')}
          layout="stack"
          size="sm"
          items={chart.family.map((m) => ({
            id: m.id,
            title: m.displayName,
            details: [
              ...(m.relation ? [{ text: text(RELATION_WORD[m.relation]) }] : []),
              { text: text('fileNumberShort', { number: m.fileNumber }) },
              { text: ageText(text, m.birthDate, m.birthDateEstimated) },
            ],
            href: `/patients/${m.id}`,
          }))}
          onOpen={(id, event) => {
            event.preventDefault();
            onOpen(id);
          }}
        />
      ) : (
        <EmptyState icon="users" title={text('aloneTitle')} description={text('aloneText')} />
      )}
    </ChartCard>
  );
}

export function DoctorsCard({
  chart,
  onChange,
  muted,
}: {
  chart: PatientChart;
  onChange: (() => void) | null;
  muted: boolean;
}) {
  const text = usePatientText();
  return (
    <ChartCard
      title={text('doctors')}
      muted={muted}
      action={
        onChange && (
          <Button variant="ghost" size="sm" startIcon="pencil" onClick={onChange}>
            {text('change')}
          </Button>
        )
      }
    >
      {chart.treatingDoctors.length > 0 ? (
        <RecordList
          aria-label={text('doctors')}
          layout="stack"
          size="sm"
          framed={false}
          items={chart.treatingDoctors.map((d) => ({
            id: d.memberId,
            title: d.name,
            ...(d.active
              ? {}
              : {
                  details: [{ text: text('doctorLeftText') }],
                  badge: { label: text('inactive'), tone: 'neutral' as const },
                  dim: true,
                }),
          }))}
        />
      ) : (
        <EmptyState
          icon="stethoscope"
          title={text('noDoctorsTitle')}
          description={text('noDoctorsText')}
        />
      )}
    </ChartCard>
  );
}

function valueOf(text: PatientText, field: ChartField): string {
  const v = field.value;
  if (v === null || v === '' || (Array.isArray(v) && v.length === 0)) return '';
  const label = (id: string) => {
    const o = field.options.find((x) => x.id === id);
    if (!o) return '';
    return o.archived ? text('archivedChoice', { label: o.label }) : o.label;
  };
  switch (field.type) {
    case 'single_choice':
      return typeof v === 'string' ? label(v) : '';
    case 'multi_choice':
      return Array.isArray(v)
        ? v
            .map(label)
            .filter((l) => l !== '')
            .join('، ')
        : '';
    case 'yes_no':
      return v === true ? text('yes') : text('no');
    case 'date':
      return typeof v === 'string' ? shortDate(v) : '';
    case 'phone':
      return typeof v === 'string' ? nationalPhone(v) : '';
    case 'text':
    case 'long_text':
    case 'number':
      return String(v);
  }
}

export function FieldsCard({ chart, muted }: { chart: PatientChart; muted: boolean }) {
  const text = usePatientText();
  if (chart.fields.length === 0) return null;
  const sections = new Map<string, ChartField[]>();
  for (const f of chart.fields) sections.set(f.section, [...(sections.get(f.section) ?? []), f]);
  const list: DescriptionListSection[] = [...sections].map(([title, fields]) => ({
    id: title,
    title,
    rows: [...fields]
      .sort((a, b) => a.order - b.order)
      .map((f) => ({
        id: f.key,
        label: f.label,
        value: valueOf(text, f),
        ...(f.type === 'phone' ? { kind: 'latin' as const } : {}),
        ...(f.sensitive
          ? { badge: { label: text('sensitive'), tone: 'warning' as const, icon: 'eye' as const } }
          : {}),
      })),
  }));
  return (
    <ChartCard title={text('secFields')} description={text('fieldsCardText')} muted={muted}>
      <DescriptionList aria-label={text('secFields')} sections={list} />
    </ChartCard>
  );
}

type ReadRow = ChartReadPage['reads'][number] & { id: string };

export function ReadsCard({
  id,
  page,
  loading,
}: {
  /** The chart: «السجل كاملًا» opens its full log (A-03-10). */
  id: string;
  page: ChartReadPage | undefined;
  loading: boolean;
}) {
  const text = usePatientText();
  const common = useText();
  const who = (r: ReadRow) =>
    r.support ? text('supportReader', { name: r.supportAgentName ?? '' }) : (r.actorName ?? '');
  const role = (r: ReadRow) =>
    [r.roles.map((x) => common(ROLE_TEXT[x])).join('، '), r.branchName ?? text('allBranches')].join(
      ' · ',
    );
  const columns: DataTableColumn<ReadRow>[] = [
    { id: 'who', header: text('readWho'), value: who },
    { id: 'role', header: text('readRole'), value: role, wrap: true },
    {
      id: 'at',
      header: text('readAt'),
      value: (r) => `${shortDate(r.at)} ${clock(r.at)}`,
      kind: 'latin',
    },
  ];
  const rows = (page?.reads ?? []).map((r, i) => ({ ...r, id: `${r.at}-${String(i)}` }));
  return (
    <ChartCard
      title={text('readsTitle')}
      description={text('readsText')}
      action={
        <Link
          to="/patients/$id/reads"
          params={{ id }}
          className="text-data font-semibold leading-body"
        >
          {text('readLogFull')}
        </Link>
      }
    >
      <DataTable
        aria-label={text('readsTitle')}
        columns={columns}
        rows={rows}
        getRowId={(r) => r.id}
        loading={loading}
      />
      {page !== undefined && (
        <span className="text-caption leading-body text-text-muted">
          {text('readsCount', { count: page.total })}
        </span>
      )}
    </ChartCard>
  );
}
