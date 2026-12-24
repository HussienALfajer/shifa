// A report's draft at `/patients/:id/reports/:reportId` (slice A-08-07; `A08Report`; spec A-08
// criterion 19), read once per opening (each read is audited), and one page for each way it can
// fail: no permission, not there or another doctor's, issued already, no answer.

import type { ReportsKey } from '@shifa/i18n';
import { Button, type IconName } from '@shifa/ui';
import { useParams } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { writesNotes } from '../data.ts';
import { DocumentViewer } from '../documents/viewer.tsx';
import { Whole } from '../whole.tsx';
import { NoReport, useReport } from './data.ts';
import { ReportEditor } from './editor.tsx';
import { BackLink, ReportLoading } from './head.tsx';
import { useReportText } from './text.ts';

const GONE = {
  denied: { icon: 'eye-slash', title: 'deniedTitle', words: 'deniedText' },
  missing: { icon: 'magnifying-glass', title: 'missingTitle', words: 'missingText' },
  issued: { icon: 'check-circle', title: 'goneIssuedTitle', words: 'goneIssuedText' },
} as const satisfies Record<
  NoReport['why'],
  { icon: IconName; title: ReportsKey; words: ReportsKey }
>;

function OneReport({ patientId, id }: { patientId: string; id: string }) {
  const text = useReportText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const writes = writesNotes(session);
  const read = useReport(tenantId, id, writes);
  const [opened, setOpened] = useState(false);
  // A draft of another patient is not this address's.
  const page = read.data?.report.patientId === patientId ? read.data : undefined;
  const { error } = read;
  let gone: NoReport | null = error instanceof NoReport ? error : null;
  if (session !== undefined && !writes) gone = new NoReport('denied');
  else if (read.data !== undefined && page === undefined) gone = new NoReport('missing');
  let body: ReactNode;
  if (gone !== null) {
    const { icon, title, words } = GONE[gone.why];
    const { documentId } = gone;
    body = (
      <>
        <Whole
          icon={icon}
          title={text(title)}
          text={text(words, { sex: 'male' })}
          action={
            <>
              {documentId !== null && (
                <Button
                  variant="primary"
                  startIcon="eye"
                  onClick={() => {
                    setOpened(true);
                  }}
                >
                  {text('goneIssuedOpen')}
                </Button>
              )}
              <BackLink patientId={patientId} visitId={null} />
            </>
          }
        />
        {opened && documentId !== null && (
          <DocumentViewer
            tenantId={tenantId}
            id={documentId}
            openVisits={[]}
            onChanged={() => undefined}
            onClose={() => {
              setOpened(false);
            }}
          />
        )}
      </>
    );
  } else if (page !== undefined) body = <ReportEditor tenantId={tenantId} read={page} />;
  else if (read.isError)
    body = (
      <Whole
        icon="warning"
        title={text('failedTitle')}
        text={text('failedText')}
        action={
          <Button variant="primary" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  else body = <ReportLoading />;
  return (
    <AppFrame current="patients" title="" description="">
      {body}
    </AppFrame>
  );
}

export function ReportPage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const id = params['reportId'] ?? '';
  return <OneReport key={id} patientId={params['id'] ?? ''} id={id} />;
}
