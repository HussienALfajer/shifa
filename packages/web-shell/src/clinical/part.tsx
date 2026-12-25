// One titled part of what is chosen before an issue (slice A-08-06; `A08IssueDialog`'s `.isPart`).
import { type ReactNode, useId } from 'react';

export function Part({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="m-0 text-data leading-heading font-semibold">
        {title}
      </h3>
      {children}
    </section>
  );
}
