// A row of «قوالبي وباقاتي» and of «أدوية العيادة» (slice A-08-07; `A08Templates`, `A08ClinicDrugs`):
// its name, what it holds, its marks, and what can be done with it at the end of the line.
import { Badge, type BadgeProps } from '@shifa/ui';
import type { ReactNode } from 'react';

export interface RowBadge {
  label: string;
  tone: NonNullable<BadgeProps['tone']>;
}

export function Rows({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul
      aria-label={label}
      className="m-0 flex list-none flex-col divide-y divide-border-default rounded-control border border-border-default bg-bg-surface p-0"
    >
      {children}
    </ul>
  );
}

export function Row({
  name,
  what,
  badges = [],
  meta,
  tools,
  children,
}: {
  name: string;
  what?: string | undefined;
  badges?: readonly RowBadge[] | undefined;
  meta?: string | undefined;
  tools?: ReactNode;
  /** Under the row, when it is being changed. */
  children?: ReactNode;
}) {
  return (
    <li data-testid="template-row" className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
          <strong className="text-body leading-body break-words">
            <bdi>{name}</bdi>
          </strong>
          {what !== undefined && what !== '' && (
            <span className="text-data leading-body break-words">{what}</span>
          )}
          {(badges.length > 0 || meta !== undefined) && (
            <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
              {badges.map((b) => (
                <Badge key={b.label} tone={b.tone} size="sm">
                  {b.label}
                </Badge>
              ))}
              {meta}
            </span>
          )}
        </span>
        {tools !== undefined && <span className="flex flex-wrap items-center gap-2">{tools}</span>}
      </div>
      {children}
    </li>
  );
}
