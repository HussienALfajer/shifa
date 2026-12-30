// A consent's text as the patient reads it (slice B-02-10; design/screens/dental-plans/page, texts-edit):
// large, one part under the other. The page of the patient and the look of a text being written share it.
import type { Schemas } from '@shifa/api-client-ts';
import type { ReactNode } from 'react';
import { type ConsentsText, PARTS } from './text.ts';

/** Each line stands alone in what the clinic writes. */
export const linesOf = (words: string): string[] =>
  words
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '');

/** Paragraphs, or the risks under each other: as the paper prints them. */
function Part({
  title,
  words,
  isList = false,
}: {
  title: string;
  words: string;
  isList?: boolean;
}) {
  const lines = linesOf(words);
  // biome-ignore-start lint/suspicious/noArrayIndexKey: the lines of a text that never changes here
  return (
    <section className="flex flex-col gap-1">
      <h2 className="m-0 text-heading-md leading-heading font-bold">{title}</h2>
      {isList ? (
        <ul className="m-0 list-disc ps-6">
          {lines.map((line, at) => (
            <li key={at}>{line}</li>
          ))}
        </ul>
      ) : (
        lines.map((line, at) => (
          <p key={at} className="m-0">
            {line}
          </p>
        ))
      )}
    </section>
  );
  // biome-ignore-end lint/suspicious/noArrayIndexKey: as above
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
        <Part key={part} title={text(name)} words={parts[part]} isList={part === 'risks'} />
      ))}
      {line && <Part title={text('partLine', { dentist: line.dentist })} words={line.words} />}
    </article>
  );
}
