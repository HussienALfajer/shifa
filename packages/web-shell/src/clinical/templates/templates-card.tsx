// «قوالبي وباقاتي» and «أدوية العيادة» on «حسابي» (slice A-08-07): a doctor's way to them.
import { Link } from '@tanstack/react-router';
import { useSignedIn } from '../../account/data.ts';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useCapabilities } from '../../capabilities.ts';
import { useConsentsText } from '../consents/text.ts';
import { writesNotes } from '../data.ts';
import { Panel } from '../panel.tsx';
import { useTemplateText } from './text.ts';

export function TemplatesCard() {
  const text = useTemplateText();
  const consents = useConsentsText();
  const session = useSignedIn();
  const { data: features } = useCapabilities(session?.tenantId ?? '');
  if (!writesNotes(session)) return null;
  return (
    <Panel title={text('title')} caption={text('subtitle')}>
      <div className="flex flex-wrap gap-2">
        <Link to="/account/templates" className={buttonLinkClass('secondary')}>
          {text('open')}
        </Link>
        <Link to="/account/clinic-drugs" className={buttonLinkClass('ghost')}>
          {text('clinicDrugs')}
        </Link>
        {/* A dentist writes them too, and the settings are the owner's page. */}
        {features?.entitlements['pack.dental'] === true && (
          <Link to="/settings/consent-texts" className={buttonLinkClass('ghost')}>
            {consents('textsTitle')}
          </Link>
        )}
      </div>
    </Panel>
  );
}
