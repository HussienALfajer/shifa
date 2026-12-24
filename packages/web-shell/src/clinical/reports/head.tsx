// The top of the report pages (slice A-08-07; `A08Report`): where the doctor came from, whose report
// it is, and every alert of the chart in sight while it is written.
import { Card, CardBody, RecordHeader, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useSignedIn } from '../../account/data.ts';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { holds } from '../../patients/data.ts';
import { type Alert, AlertChips } from '../alerts.tsx';
import { Crumbs } from '../crumbs.tsx';
import type { PatientHead } from '../data.ts';
import { ageOfHead, useClinicalText } from '../text.ts';
import { useReportText } from './text.ts';

export function ReportHead({
  patient,
  alerts,
  visitId,
  title,
}: {
  patient: PatientHead;
  alerts: readonly Alert[];
  /** The visit it is written from; null from the chart. */
  visitId: string | null;
  /** The last of the path. */
  title: string;
}) {
  const text = useReportText();
  const clinical = useClinicalText();
  const canOpen = holds(useSignedIn(), 'patients.view');
  const age = ageOfHead(clinical, patient);
  return (
    <>
      <Crumbs
        items={[
          visitId !== null ? (
            <Link key="visit" to="/visits/$id" params={{ id: visitId }}>
              {text('visit')}
            </Link>
          ) : canOpen ? (
            <Link
              key="chart"
              to="/patients/$id"
              params={{ id: patient.id }}
              search={{ tab: 'clinical' }}
            >
              {patient.displayName}
            </Link>
          ) : (
            patient.displayName
          ),
          title,
        ]}
      />
      <RecordHeader
        title={patient.displayName}
        idLabel={clinical('fileLabel')}
        idValue={String(patient.fileNumber)}
        compact
        badges={[
          { label: clinical(patient.sex === 'female' ? 'sexFemale' : 'sexMale') },
          patient.age.estimated
            ? { label: age, tip: clinical('ageAboutTip') }
            : { label: age, icon: 'calendar' },
        ]}
      />
      <AlertChips alerts={alerts} />
    </>
  );
}

export function BackLink({ patientId, visitId }: { patientId: string; visitId: string | null }) {
  const text = useReportText();
  if (visitId !== null)
    return (
      <Link to="/visits/$id" params={{ id: visitId }} className={buttonLinkClass('secondary')}>
        {text('backToVisit')}
      </Link>
    );
  return (
    <Link
      to="/patients/$id"
      params={{ id: patientId }}
      search={{ tab: 'clinical' }}
      className={buttonLinkClass('secondary')}
    >
      {text('backToChart')}
    </Link>
  );
}

export function ReportLoading() {
  const text = useReportText();
  return (
    <SkeletonGroup label={text('loading')} className="flex flex-col gap-5">
      <RecordHeader title="" loading loadingLabel={text('loading')} compact />
      <Card>
        <CardBody>
          <SkeletonText lines={8} />
        </CardBody>
      </Card>
    </SkeletonGroup>
  );
}
