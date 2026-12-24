// The ways into «تقرير جديد» (slice A-08-07; `A08Documents`, `A08Report`; spec A-08 criterion 19): a
// card of the visit, and a button over the chart's visits and documents. What was issued is read in
// the chart, so the visit's card holds only the way to a new one.
import { Icon } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { Panel } from '../panel.tsx';
import { useReportText } from './text.ts';

export function NewReportLink({
  patientId,
  visitId,
}: {
  patientId: string;
  visitId: string | null;
}) {
  const text = useReportText();
  return (
    <Link
      to="/patients/$id/reports/new"
      params={{ id: patientId }}
      search={visitId === null ? {} : { visit: visitId }}
      className={buttonLinkClass('secondary')}
    >
      <Icon name="plus" />
      {text('newReport')}
    </Link>
  );
}

export function ReportsCard({ patientId, visitId }: { patientId: string; visitId: string }) {
  const text = useReportText();
  return (
    <Panel
      data-testid="visit-reports"
      title={text('cardTitle')}
      caption={text('cardText')}
      action={<NewReportLink patientId={patientId} visitId={visitId} />}
    >
      {null}
    </Panel>
  );
}
