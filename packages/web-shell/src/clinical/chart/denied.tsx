// «السجل السريري» and «التاريخ المرضي» for who reads no clinical content (slice A-07-13;
// `A07Chart` states `reception` and `ownerOff`; spec A-07 criterion 28, gap 18; OD-106): nothing of
// the record is asked for or hinted at. The owner is told what is closed and where to open it.
import { EmptyState, Icon } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { Panel } from '../panel.tsx';
import { useClinicalText } from '../text.ts';
import type { ClosedWhy } from './data.ts';
import { AttachButton, useCanAttach } from './files-slots.tsx';

export function RecordClosed({
  title,
  why,
  patientId,
  name,
}: {
  /** The tab's name, which its card carries for screen readers. */
  title: string;
  why: ClosedWhy;
  patientId: string;
  name: string;
}) {
  const text = useClinicalText();
  const attaches = useCanAttach();
  if (why === 'notYours')
    return (
      <Panel title={title} titleHidden data-testid="record-denied">
        <EmptyState
          icon="eye-slash"
          title={text('chartNotYoursTitle')}
          description={text('chartNotYoursText')}
        />
      </Panel>
    );
  if (why === 'ownerOff')
    return (
      <Panel title={title} titleHidden data-testid="record-denied">
        <EmptyState
          icon="eye-slash"
          title={text('chartOwnerOffTitle')}
          description={text('chartOwnerOffText')}
          actions={
            <Link to="/team" className={buttonLinkClass('secondary')}>
              <Icon name="gear" />
              {text('chartOwnerOffOpen')}
            </Link>
          }
        />
      </Panel>
    );
  return (
    <Panel title={title} titleHidden data-testid="record-denied">
      <EmptyState
        icon="eye-slash"
        title={text('chartDeniedTitle')}
        description={text(attaches ? 'chartDeniedAttachText' : 'chartDeniedText')}
        {...(attaches ? { actions: <AttachButton patientId={patientId} name={name} /> } : {})}
      />
    </Panel>
  );
}
