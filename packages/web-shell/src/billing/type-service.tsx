// A-04's type form shows the type's default service (slice A-06-10 checkpoint 3; analysis 2
// item 3; SCH-05): read only, by name, with the link to «الأسعار والخدمات», where the link is
// made. Only for a member who sets up billing; anyone else sees nothing and reads nothing.
import { Link } from '@tanstack/react-router';
import { useSignedIn } from '../account/data.ts';
import { billingAccess } from './data.ts';
import { BILLING_PATHS } from './frame.tsx';
import { useService } from './setup-data.ts';
import { useBillingText } from './text.ts';

interface Props {
  tenantId: string;
  serviceId: string | null;
}

export function TypeService(props: Props) {
  const session = useSignedIn();
  if (!billingAccess(session).setup) return null;
  return <ServiceLine {...props} />;
}

function ServiceLine({ tenantId, serviceId }: Props) {
  const text = useBillingText();
  const service = useService(tenantId, serviceId);
  const name =
    serviceId === null
      ? text('typeServiceNone')
      : service.data
        ? service.data.active
          ? service.data.name
          : `${service.data.name} · ${text('typeServiceUnknown')}`
        : service.isError
          ? text('typeServiceUnknown')
          : '…';
  return (
    <div className="flex flex-col gap-1" data-field="default-service">
      <span className="text-data font-semibold">{text('typeServiceLabel')}</span>
      <span className="text-data">{name}</span>
      <Link to={BILLING_PATHS.services} className="text-caption font-medium text-brand-primary">
        {text('typeServiceLink')}
      </Link>
    </div>
  );
}
