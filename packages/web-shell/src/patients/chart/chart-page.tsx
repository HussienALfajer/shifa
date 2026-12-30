// «ملف المريض» (slice A-03-09), as the owner approved `A03Chart` on 2026-11-27: `GET
// /patients/:id` once per opening (it writes the read audit row, criterion 18), RecordHeader
// (file number, sex, age with «~» and its tip, phones, previous number, registering branch and
// date, last edit, criterion 32), the tabs (tabs.tsx, A-07-13), and the actions `allowed` says (criterion 23): edit,
// the owner's «المزيد» (merge comes with A-03-10; archive), restore. States: archived (for the
// owner and for others), merged (leads to the kept chart), not found or hidden (one page),
// loading, error, the support session read-only. A stale archive or restore reloads with who saved.
import {
  Button,
  Callout,
  Card,
  CardBody,
  EmptyState,
  Icon,
  RecordHeader,
  SkeletonGroup,
  SkeletonText,
  useToast,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { ChartInvoiceButton } from '../../billing/invoice/entry.tsx';
import { useLateAtDesk } from '../../clinical/charging/overdue.ts';
import { recordKey } from '../../clinical/chart/data.ts';
import { attachmentsKey } from '../../clinical/files/data.ts';
import { WalkInVisitButton } from '../../clinical/open-visit.tsx';
import { isSupport } from '../../guard.ts';
import { MessagesCard } from '../../messaging/history/messages-card.tsx';
import {
  ChartSimilar,
  OnlineBookingCard,
  onlineBadges,
} from '../../online-requests/chart-online.tsx';
import { useRequestText } from '../../online-requests/text.ts';
import { AccountCard } from '../../patient-app/account/account.tsx';
import { ReadOnlyNote } from '../../support/support-banner.tsx';
import { ChartMissing, chartKey, holds, type PatientChart, useChart, useReads } from '../data.ts';
import { type FormTarget, PatientFormHost } from '../form/host.tsx';
import { clock, nationalPhone, shortDate } from '../format.ts';
import { ageText, SEX_WORD, usePatientText } from '../text.ts';
import { ChartActions, type Stale, StateQuestion } from './actions.tsx';
import { DoctorsCard, FamilyCard, FieldsCard, ReadsCard } from './cards.tsx';
import { ChartTabs } from './tabs.tsx';

export function ChartPage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const id = params['id'] ?? '';
  // A new chart opened from this one (a family link) starts afresh: nothing of the last one kept.
  return <Chart key={id} id={id} />;
}

function Chart({ id }: { id: string }) {
  const text = usePatientText();
  const onlineText = useRequestText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const chart = useChart(tenantId, id);
  const data = chart.data;
  const reads = useReads(tenantId, id, data?.allowed.readLog === true);
  const [form, setForm] = useState<FormTarget | null>(null);
  const [asking, setAsking] = useState<'archive' | 'restore' | null>(null);
  const [stale, setStale] = useState<Stale | null>(null);
  const late = useLateAtDesk(tenantId, id, session);
  const support = isSupport(session);
  const canManage = holds(session, 'patients.manage') && !support;

  const open = (other: string) => {
    void navigate({ to: '/patients/$id', params: { id: other } });
  };
  const reload = async () => {
    const next = await chart.refetch();
    return next.data;
  };
  const replace = (next: PatientChart) => {
    queryClient.setQueryData(chartKey(tenantId, id), next);
    void queryClient.invalidateQueries({ queryKey: ['clinic', tenantId, 'patients', 'reads', id] });
    // Archived or restored: what may be written in the record is no longer what was read.
    if (next.state !== data?.state) {
      for (const part of ['summary', 'history'])
        void queryClient.invalidateQueries({ queryKey: [...recordKey(tenantId, id), part] });
      void queryClient.invalidateQueries({ queryKey: attachmentsKey(tenantId, id) });
    }
  };

  const back = (
    <div>
      <Link to="/patients" className="inline-flex items-center gap-1 text-data font-medium">
        <Icon name="arrow-back" />
        {text('pageTitle')}
      </Link>
    </div>
  );

  let body;
  if (chart.isPending) {
    body = (
      <SkeletonGroup label={text('chartLoading')}>
        <RecordHeader title="" loading loadingLabel={text('chartLoading')} />
        <SkeletonText lines={6} />
      </SkeletonGroup>
    );
  } else if (chart.error instanceof ChartMissing) {
    body = (
      <Card>
        <CardBody>
          <EmptyState
            icon="magnifying-glass"
            size="page"
            headingLevel={1}
            title={text('notFoundTitle')}
            description={text('notFoundText')}
            actions={
              <Button variant="primary" onClick={() => void navigate({ to: '/patients' })}>
                {text('backToPatients')}
              </Button>
            }
          />
        </CardBody>
      </Card>
    );
  } else if (data === undefined) {
    body = (
      <Card>
        <CardBody>
          <EmptyState
            icon="warning"
            size="page"
            headingLevel={1}
            title={text('chartFailedTitle')}
            description={text('chartFailedText')}
            actions={
              <Button variant="primary" onClick={() => void chart.refetch()}>
                {text('retry')}
              </Button>
            }
          />
        </CardBody>
      </Card>
    );
  } else {
    const { allowed } = data;
    const archived = data.state === 'archived';
    const merged = data.state === 'merged';
    const readOnly = support || merged || archived || !allowed.edit;
    const registered = shortDate(data.createdAt);
    body = (
      <>
        {stale && (
          <Callout tone="warning" icon="clock" title={text('staleTitle')}>
            {text(stale.name === null ? 'staleChartNoName' : 'staleChart', {
              name: stale.name ?? '',
              time: clock(stale.at),
            })}
          </Callout>
        )}
        {archived && (
          <Callout
            tone="warning"
            icon="archive"
            title={text('archivedTitle')}
            action={
              allowed.restore && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setAsking('restore');
                  }}
                >
                  {text('restore')}
                </Button>
              )
            }
          >
            {allowed.restore
              ? text('archivedOwnerText', { date: shortDate(data.archivedAt ?? data.updatedAt) })
              : text('archivedOtherText')}
          </Callout>
        )}
        {merged && data.mergedInto !== null && (
          <Callout
            tone="info"
            title={text('mergedTitle', { number: data.mergedInto.fileNumber })}
            action={
              <Link
                to="/patients/$id"
                params={{ id: data.mergedInto.id }}
                className="text-data font-semibold"
              >
                {text('openFile', { number: data.mergedInto.fileNumber })}
              </Link>
            }
          >
            {text('mergedText', { number: data.fileNumber, kept: data.mergedInto.fileNumber })}
          </Callout>
        )}
        <ChartSimilar tenantId={tenantId} chart={data} onReload={() => void reload()} />
        <RecordHeader
          title={data.displayName}
          idLabel={text('fileLabel')}
          idValue={String(data.fileNumber)}
          muted={archived || merged}
          badges={[
            { label: text(SEX_WORD[data.sex]) },
            data.birthDateEstimated
              ? { label: ageText(text, data.birthDate, true), tip: text('approxTip') }
              : { label: ageText(text, data.birthDate, false), icon: 'calendar' as const },
            ...(archived ? [{ label: text('badgeArchived'), icon: 'archive' as const }] : []),
            ...(merged ? [{ label: text('badgeMerged'), tone: 'info' as const }] : []),
            ...onlineBadges(onlineText, data),
            ...late.map((label) => ({ label, tone: 'danger' as const })),
          ]}
          facts={[
            { label: text('phone'), value: nationalPhone(data.contactPhone), kind: 'latin' },
            ...(data.secondPhone
              ? [
                  {
                    label: text('phone2'),
                    value: nationalPhone(data.secondPhone),
                    kind: 'latin' as const,
                  },
                ]
              : []),
            ...(data.previousFileNumber
              ? [
                  {
                    label: text('previous'),
                    value: data.previousFileNumber,
                    kind: 'latin' as const,
                  },
                ]
              : []),
            {
              label: text('registeredIn'),
              value: data.registeredBranch
                ? `${data.registeredBranch.name} · ${registered}`
                : registered,
            },
          ]}
          meta={
            data.updatedByName === null
              ? text('lastEditNoName', { date: shortDate(data.updatedAt) })
              : text('lastEdit', { date: shortDate(data.updatedAt), name: data.updatedByName })
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {!archived && !merged && (
                <>
                  <WalkInVisitButton patientId={id} name={data.displayName} />
                  <ChartInvoiceButton tenantId={tenantId} patientId={id} />
                </>
              )}
              <ChartActions
                chart={data}
                onEdit={() => {
                  setForm({ kind: 'edit', chart: data });
                }}
                onArchive={() => {
                  setAsking('archive');
                }}
                onMerge={() => {
                  void navigate({ to: '/patients/$id/merge', params: { id } });
                }}
              />
            </div>
          }
          readOnlyNote={
            support || (readOnly && !archived && !merged) ? <ReadOnlyNote /> : undefined
          }
        />
        <ChartTabs
          session={session}
          chart={data}
          data={
            <>
              <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
                <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
                  <FamilyCard
                    chart={data}
                    muted={archived || merged}
                    onAdd={
                      canManage && allowed.edit
                        ? () => {
                            setForm({ kind: 'new', phone: data.contactPhone });
                          }
                        : null
                    }
                    onOpen={open}
                  />
                  <AccountCard
                    chart={data}
                    muted={archived || merged}
                    onEdit={
                      canManage && allowed.edit
                        ? () => {
                            setForm({ kind: 'edit', chart: data });
                          }
                        : null
                    }
                  />
                  <FieldsCard chart={data} muted={archived || merged} />
                </div>
                <div className="flex min-w-0 flex-col gap-5">
                  <DoctorsCard
                    chart={data}
                    muted={archived || merged}
                    onChange={
                      allowed.edit
                        ? () => {
                            setForm({ kind: 'edit', chart: data });
                          }
                        : null
                    }
                  />
                  <OnlineBookingCard
                    chart={data}
                    onChart={replace}
                    onReload={() => void reload()}
                  />
                  <MessagesCard
                    of={{ kind: 'patient', id }}
                    phone={data.contactPhone}
                    readOnly={archived || merged}
                  />
                </div>
              </div>
              {allowed.readLog && <ReadsCard id={id} page={reads.data} loading={reads.isPending} />}
            </>
          }
        />
        {asking && (
          <StateQuestion
            chart={data}
            kind={asking}
            onClose={() => {
              setAsking(null);
            }}
            onDone={(next) => {
              setAsking(null);
              setStale(null);
              replace(next);
              void queryClient.invalidateQueries({
                queryKey: ['clinic', tenantId, 'patients', 'count'],
              });
              toast.show({
                type: 'success',
                title: text(asking === 'archive' ? 'archivedToast' : 'restoredToast', {
                  number: next.fileNumber,
                }),
              });
            }}
            onStale={(found) => {
              setAsking(null);
              if (found) setStale(found);
              void reload();
            }}
          />
        )}
      </>
    );
  }

  return (
    <AppFrame current="patients" title="" description="">
      {back}
      {body}
      {form && (
        <PatientFormHost
          target={form}
          onTarget={setForm}
          onClose={() => {
            setForm(null);
          }}
          onOpenChart={(other) => {
            setForm(null);
            open(other);
          }}
          onEdited={(next) => {
            setForm(null);
            setStale(null);
            replace(next);
            toast.show({ type: 'success', title: text('editedToast') });
          }}
          onReload={() => {
            void reload().then((next) => {
              if (next) setForm({ kind: 'edit', chart: next });
            });
          }}
          onGone={() => void reload()}
        />
      )}
    </AppFrame>
  );
}
