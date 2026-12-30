// A consent's text as the patient reads it (slice B-02-10; design/screens/dental-plans/page, texts-edit):
// large, one part under the other. The page of the patient and the look of a text being written share it.
import type { Schemas } from '@shifa/api-client-ts';
import type { ReactNode } from 'react';
import { type ConsentsText, PARTS } from './text.ts';

/** Every risk is a line of its own in what the clinic writes. */
export const linesOf = (words: string): string[] =>
  words
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '');

function Part({ title, words }: { title: string; words: string }) {
  const lines = linesOf(words);
  return (
    <section className="flex flex-col gap-1">
      <h2 className="m-0 text-heading-md leading-heading font-bold">{title}</h2>
      {lines.length > 1 ? (
        <ul className="m-0 list-disc ps-6">
          {lines.map((line, at) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the lines of a text that never changes here
            <li key={at}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="m-0">{lines[0]}</p>
      )}
    </section>
  );
}

export function ConsentReading({
  words: { title, parts },
  who,
  line,
  text,
}: {
  words: { title: string; parts: Schemas['ConsentParts'] };
  /** Whose it is and of what: between the title and the parts. */
  who?: ReactNode;
  /** The dentist's own line for this patient. */
  line?: { dentist: string; words: string } | null;
  text: ConsentsText;
}) {
  return (
    <article className="flex flex-col gap-4 text-heading-sm leading-reading break-words">
      <h1 className="m-0 text-heading-lg leading-heading font-bold">{title}</h1>
      {who}
      {PARTS.map(([part, name]) => (
        <Part key={part} title={text(name)} words={parts[part]} />
      ))}
      {line && <Part title={text('partLine', { dentist: line.dentist })} words={line.words} />}
    </article>
  );
}
