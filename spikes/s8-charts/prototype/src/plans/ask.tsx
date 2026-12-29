// A question with one answer that acts and one that leaves.
import { Button, Card, CardBody, CardHeader, Dialog, DialogContent } from '@shifa/ui';
import type { ReactNode } from 'react';
import { closes } from './frame.tsx';

export function Ask({
  title,
  text,
  wide = false,
  ok,
  off = false,
  danger = false,
  onOk,
  no = 'إلغاء',
  onNo,
  onClose,
  children,
}: {
  title: string;
  text?: string;
  wide?: boolean;
  ok?: string | undefined;
  off?: boolean;
  danger?: boolean;
  onOk?: () => void;
  no?: string;
  /** What the second button does, when it is more than closing. */
  onNo?: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={closes(onClose)}>
      <DialogContent
        title={title}
        description={text}
        closeLabel="إغلاق"
        className={wide ? 'b2-wide' : undefined}
      >
        <div className="b2-stack">
          {children}
          <div className="v-acts v-foot">
            {ok ? (
              <Button variant={danger ? 'danger' : 'primary'} disabled={off} onClick={onOk}>
                {ok}
              </Button>
            ) : null}
            <Button variant="ghost" onClick={onNo ?? onClose}>
              {no}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
export function Box({
  title,
  end,
  children,
}: {
  title: string;
  end?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader title={title} actions={end} />
      <CardBody>
        <div className="b2-stack">{children}</div>
      </CardBody>
    </Card>
  );
}
/** Names and amounts, one under the other. */
export function Pairs({ rows }: { rows: readonly (readonly [string, ReactNode, boolean?])[] }) {
  return (
    <dl className="b2-pairs">
      {rows.map(([name, value, strong]) => (
        <div key={name} data-strong={strong}>
          <dt>{name}</dt>
          <dd>
            <bdi>{value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );
}
