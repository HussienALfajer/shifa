// «من فتح هذا الملف», the owner's full log (slice A-03-10), as the owner approved `A03ReadLog` on
// 2026-11-27 (contract row "Log"; criteria 19, 33, 36): `GET /patients/:id/reads` by page of 50,
// newest first, the DataTable with «مع الحقول الحساسة», the Pagination, «الكل» / «الدعم الفني» with
// their counts (improvement 6); none yet (safety: the owner's own opening is always there), error
// with retry, a support session told its own opening is logged. The log writes no read row and
// this page never reads the chart (each read is audited), so the back link names no patient.
import {
  Button,
  Callout,
  Card,
  CardBody,
  DataTable,
  type DataTableColumn,
  Icon,
  Pagination,
  SegmentedControl,
} from '@shifa/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, Navigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { ROLE_TEXT } from '../../chooser/chooser-text.ts';
import { isSupport } from '../../guard.ts';
import { useShell } from '../../providers.tsx';
import { useText } from '../../text.ts';
import { type ChartReadPage, holds, patientsKey } from '../data.ts';
import { clock, shortDate } from '../format.ts';
import { usePatientText } from '../text.ts';

export const READ_LOG_SIZE = 50;

type Filter = 'all' | 'only';
type ReadRow = ChartReadPage['reads'][number] & { id: string };

function useReadLog(tenantId: string, id: string, page: number, filter: Filter, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...patientsKey(tenantId), 'read-log', id, filter, page],
    queryFn: async () => {
      const { data } = await shell.api.GET('/patients/{id}/reads', {
        params: {
          path: { id },
          query: {
            page,
            pageSize: READ_LOG_SIZE,
            ...(filter === 'only' ? { support: 'only' as const } : {}),
          },
        },
      });
      if (!data) throw new Error('GET /patients/:id/reads failed');
      return data;
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function ReadLogPage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const id = params['id'] ?? '';
  const session = useSignedIn();
  if (!session) return null;
  if (!holds(session, 'patients.read_log.view')) {
    return <Navigate to="/patients/$id" params={{ id }} replace />;
  }
  return (
    <ReadLog key={id} id={id} tenantId={session.tenantId ?? ''} support={isSupport(session)} />
  );
}

function ReadLog({ id, tenantId, support }: { id: string; tenantId: string; support: boolean }) {
  const text = usePatientText();
  const common = useText();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<Filter>('all');
  const log = useReadLog(tenantId, id, page, filter, tenantId !== '');
  const data = log.data;
  const failed = log.isError && data === undefined;
  const shownTotal = data === undefined ? 0 : filter === 'only' ? data.supportTotal : data.total;

  const columns: DataTableColumn<ReadRow>[] = [
    {
      id: 'who',
      header: text('readWho'),
      value: (r) =>
        r.support
          ? text('supportReader', { name: r.supportAgentName ?? '' })
          : (r.actorName ?? '—'),
    },
    {
      id: 'role',
      header: text('readLogRole'),
      value: (r) =>
        r.support
          ? text('readLogSupportRole')
          : r.roles.map((x) => common(ROLE_TEXT[x])).join('، '),
      wrap: true,
    },
    {
      id: 'branch',
      header: text('readLogBranch'),
      value: (r) => (r.support ? '—' : (r.branchName ?? text('allBranches'))),
    },
    {
      id: 'at',
      header: text('readAt'),
      value: (r) => `${shortDate(r.at)} ${clock(r.at)}`,
      kind: 'latin',
    },
    {
      id: 'sensitive',
      header: text('readLogSensitive'),
      value: (r) => (r.sensitiveIncluded ? text('yes') : '—'),
    },
  ];
  const rows: ReadRow[] = (data?.reads ?? []).map((r, i) => ({
    ...r,
    id: `${String(page)}-${String(i)}-${r.at}`,
  }));
  const showFilter = data !== undefined && data.total > 0;

  return (
    <AppFrame current="patients" title="" description="">
      <div>
        <Link
          to="/patients/$id"
          params={{ id }}
          className="inline-flex items-center gap-1 text-data font-medium"
        >
          <Icon name="arrow-back" />
          {text('chartBack')}
        </Link>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="m-0 text-heading-md leading-heading font-semibold">
            {text('readsTitle')}
          </h1>
          <p className="m-0 text-data leading-body text-text-muted">{text('readLogLine')}</p>
        </div>
        {showFilter && (
          <SegmentedControl
            aria-label={text('readLogFilter')}
            value={filter}
            onValueChange={(next) => {
              setFilter(next === 'only' ? 'only' : 'all');
              setPage(1);
            }}
            items={[
              { value: 'all', label: text('readLogAll'), count: data.total },
              { value: 'only', label: text('readLogSupport'), count: data.supportTotal },
            ]}
          />
        )}
      </div>
      {support && (
        <Callout tone="info" icon="eye">
          {text('readLogSupportNote')}
        </Callout>
      )}
      <Card>
        <CardBody>
          <div className="flex flex-col gap-4">
            <DataTable
              aria-label={text('readsTitle')}
              columns={columns}
              rows={rows}
              getRowId={(r) => r.id}
              loading={log.isPending}
              loadingRows={8}
              totalRows={shownTotal}
              empty={
                failed
                  ? {
                      icon: 'warning',
                      headingLevel: 2,
                      title: text('readLogFailedTitle'),
                      description: text('readLogFailedText'),
                      actions: (
                        <Button variant="primary" onClick={() => void log.refetch()}>
                          {text('retry')}
                        </Button>
                      ),
                    }
                  : {
                      icon: 'eye',
                      headingLevel: 2,
                      title: text('readLogEmptyTitle'),
                      description: text('readLogEmptyText'),
                    }
              }
            />
            {shownTotal > READ_LOG_SIZE && (
              <Pagination
                page={page}
                onPageChange={setPage}
                pageSize={READ_LOG_SIZE}
                totalItems={shownTotal}
                label={text('readLogPages')}
              />
            )}
          </div>
        </CardBody>
      </Card>
      <p className="m-0 text-caption leading-body text-text-muted">{text('readLogFoot')}</p>
    </AppFrame>
  );
}
