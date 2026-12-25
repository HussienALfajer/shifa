// The visit's summary as it looks on the patient's phone (slice A-11b-06; `A11bRelease`): the same three
// headings, an empty one left out as the app leaves it out.
import type { ReactNode } from 'react';
import { useClinicAppText } from '../text.ts';
import type { SummaryWords } from './data.ts';

const Heading = ({ children }: { children: ReactNode }) => (
  <h4 className="m-0 text-data leading-heading font-semibold">{children}</h4>
);

export function PhonePreview({
  words,
  about,
  edited,
}: {
  words: SummaryWords;
  /** «ريم · د. سامر حداد · 16/12/2026». */
  about: string;
  /** The day of the edit, when it was one. */
  edited: string | null;
}) {
  const text = useClinicAppText();
  const parts = [
    ['summaryFound', words.found],
    ['summaryTodo', words.todo],
    ['summaryFollowUp', words.followUp],
  ] as const;
  return (
    <section
      aria-label={text('summaryPhoneTitle')}
      data-testid="summary-preview"
      className="flex w-full max-w-(--shifa-size-dialog) flex-col gap-2 rounded-overlay border border-border-strong bg-bg-canvas p-4 text-body leading-body"
    >
      <h3 className="m-0 text-heading-sm leading-heading font-semibold">
        {text('summaryPhoneTitle')}
      </h3>
      <p className="m-0 text-caption leading-body text-text-muted">{about}</p>
      {edited !== null && (
        <p className="m-0 text-data leading-body font-semibold">
          {text('summaryEditedOn', { date: edited })}
        </p>
      )}
      {parts.map(
        ([title, said]) =>
          said.trim() !== '' && (
            <div key={title} className="flex flex-col gap-1">
              <Heading>{text(title)}</Heading>
              <p className="m-0 break-words whitespace-pre-line">{said.trim()}</p>
            </div>
          ),
      )}
    </section>
  );
}
