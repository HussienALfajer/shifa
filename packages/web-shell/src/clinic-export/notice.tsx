// The strip above every page of the other owners when one of them starts a full export (slice
// A-12-06; improvement 5; spec A-12 criterion 35), until each puts it away for themselves. A-09's
// inbox is to say it too (docs/backlog/reports-export.md).
import { Button, PageBanner } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useSignedIn } from '../account/data.ts';
import { useExportNotices } from './data.ts';
import { nameOf } from './job-card.tsx';
import { useExportText, whenText } from './text.ts';

export function ExportNotices() {
  const text = useExportText();
  const navigate = useNavigate();
  const { notices, dismiss } = useExportNotices(useSignedIn());
  return notices.map((n) => (
    <PageBanner
      key={n.exportId}
      tone="warning"
      icon="download"
      title={text('notice', { name: nameOf(text, n.startedBy) })}
      action={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            void navigate({ to: '/settings/export' });
          }}
        >
          {text('noticeOpen')}
        </Button>
      }
      onDismiss={() => void dismiss(n.exportId)}
      dismissLabel={text('noticeDismiss')}
    >
      {text('noticeText', { when: whenText(n.startedAt) })}
    </PageBanner>
  ));
}
