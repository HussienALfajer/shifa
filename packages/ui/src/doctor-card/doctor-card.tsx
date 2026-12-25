// DoctorCard (slice A-11a-03), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A11SheetComponents; its place is A11Clinic, and the preview of
// A11PublicPage): a doctor on the clinic's public page. A portrait, the name, the specialty with
// «موثّق», the branch, the next free time or number, the price and one action. No hook and no
// handler: it is drawn on the server and reads without scripts.
import type { ReactNode } from 'react';
import { Portrait } from '../avatar/portrait.tsx';
import { Badge } from '../badge/badge.tsx';
import { cn } from '../lib/cn.ts';
import { SkeletonText } from '../skeleton/skeleton.tsx';

export interface DoctorCardProps {
  /** With the title: «د. سامر حداد». */
  name: string;
  specialty: string;
  /** The words of the mark («موثّق»); none for a doctor not verified yet (the preview). */
  verified?: string | undefined;
  photo?: string | undefined;
  /** «فرع الشهباء وفرع الجميلية». */
  branch?: string | undefined;
  /** «أقرب موعد» and «غدًا الخميس 09:15», or «الدور اليوم» and its numbers. */
  next?: { label: string; value: ReactNode } | undefined;
  /** Set while the next time is still on its way: what a screen reader hears. */
  loading?: string | undefined;
  /** «المعاينة 150,000 ل.س», «السعر في العيادة». */
  fee?: ReactNode;
  /** The one action: a link that looks like a button. */
  action?: ReactNode;
  headingLevel?: 2 | 3 | undefined;
  className?: string | undefined;
}

export function DoctorCard({
  name,
  specialty,
  verified,
  photo,
  branch,
  next,
  loading,
  fee,
  action,
  headingLevel = 3,
  className,
}: DoctorCardProps) {
  const Heading = `h${String(headingLevel)}` as 'h3';
  return (
    <article
      data-slot="doctor-card"
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-surface border border-(--shifa-card-border) bg-(--shifa-card-bg) p-4 font-ui text-text-default shadow-card sm:p-5',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-4">
        <Portrait name={name} src={photo} />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <Heading className="m-0 text-heading-sm leading-heading font-semibold break-words">
            {name}
          </Heading>
          <span className="flex flex-wrap items-center gap-2 text-data leading-heading text-text-muted">
            {specialty}
            {verified !== undefined && <Badge tone="success">{verified}</Badge>}
          </span>
          {branch !== undefined && (
            <span className="text-caption leading-heading text-text-muted">{branch}</span>
          )}
        </div>
      </div>
      {loading !== undefined ? (
        <div
          role="status"
          aria-label={loading}
          className="flex min-h-16 items-center rounded-control bg-bg-surface px-4 py-3"
        >
          <SkeletonText lines={2} />
        </div>
      ) : (
        next !== undefined && (
          <div className="flex flex-col gap-0.5 rounded-control bg-bg-surface-raised px-4 py-3 text-caption leading-body text-text-muted">
            <span>{next.label}</span>
            <strong className="text-body leading-body font-semibold text-text-default tabular-nums">
              {next.value}
            </strong>
          </div>
        )
      )}
      {(fee !== undefined || action !== undefined) && (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 text-data leading-heading">
          <span>{fee}</span>
          {action}
        </div>
      )}
    </article>
  );
}
