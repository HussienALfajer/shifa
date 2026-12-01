// «كل المواعيد» (slice A-04-07 part 3; improvement 21): every appointment of the chart in every
// branch the member reads, newest first, 25 a page (`GET /patients/:id/appointments/history`):
// past ones marked «مضى», cancelled ones with their reason, a colleague's by date and doctor only.
import { Pagination, RecordList } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import type { BookPatient } from '../book/book-appointment.tsx';
import { usePatientHistory } from '../data.ts';
import { SideFrame } from '../frame.tsx';
import { useAppointmentText } from '../text.ts';
import { rowItem } from './rows.ts';

const PAGE_SIZE = 25;

export function HistoryPanel({
  patient,
  zone,
  onOpen,
  onClose,
}: {
  patient: BookPatient;
  zone: string;
  onOpen: (id: string, branchId: string) => void;
  onClose: () => void;
}) {
  const text = useAppointmentText();
  const session = useSignedIn();
  const [page, setPage] = useState(1);
  const history = usePatientHistory(session?.tenantId ?? '', patient.id, page, true);
  const items = history.data?.items ?? [];
  return (
    <SideFrame
      testId="appointments-history"
      title={text('histTitle')}
      description={text('histSub', { name: patient.displayName, number: patient.fileNumber })}
      onClose={onClose}
    >
      <RecordList
        aria-label={text('histTitle')}
        layout="stack"
        size="sm"
        loading={history.isPending}
        loadingRows={4}
        items={items.map((row, i) => rowItem(text, row, zone, i, true))}
        onOpen={(id, event) => {
          event.preventDefault();
          const row = items.find((r) => r.appointment?.id === id);
          if (row?.appointment) onOpen(id, row.appointment.branchId);
        }}
      />
      {(history.data?.total ?? 0) > PAGE_SIZE && (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          totalItems={history.data?.total ?? 0}
          form="compact"
          onPageChange={setPage}
        />
      )}
      <p className="m-0 text-caption text-text-muted">{text('histFoot')}</p>
    </SideFrame>
  );
}
