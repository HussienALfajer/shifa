// A whole page that says one thing (slices A-08-06, A-08-07): not there, no permission, issued
// meanwhile, no answer, and the way on from it.
import { Card, CardBody, EmptyState, type IconName } from '@shifa/ui';
import type { ReactNode } from 'react';

export function Whole({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text: string;
  action: ReactNode;
}) {
  return (
    <Card>
      <CardBody>
        <EmptyState
          icon={icon}
          size="page"
          headingLevel={1}
          title={title}
          description={text}
          actions={action}
        />
      </CardBody>
    </Card>
  );
}
