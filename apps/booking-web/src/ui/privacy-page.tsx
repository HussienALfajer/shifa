// «الخصوصية» (slice A-11a-03, drawing `A11Privacy`): the text in force and what changed in it. The
// question to agree again belongs to booking (A-11a-05).
import { Callout } from '@shifa/ui/server';
import { readPrivacy } from '../lib/api.ts';
import { settled } from '../lib/load.ts';
import { ltr, text } from '../lib/text.ts';
import { fullDate } from '../lib/time.ts';
import { Frame } from './frame.tsx';
import { H1, H2, TEXT_LINK } from './parts.tsx';

export async function PrivacyPage({ name, back }: { name: string; back?: string }) {
  const { version, date, sections, changes } = await settled(readPrivacy());
  return (
    <Frame name={name} slim mine={back !== undefined}>
      {back !== undefined && (
        <a href={back} className={TEXT_LINK}>
          {text('privacyBack')}
        </a>
      )}
      {changes.length > 0 && (
        <Callout tone="info" title={text('privacyChanged')}>
          {changes.join(' ')}
        </Callout>
      )}
      <div className="flex flex-col gap-1">
        <h1 className={H1}>{text('privacy')}</h1>
        <p className="m-0 text-caption leading-body text-text-muted">
          {text('privacyVersion', { version: ltr(String(version)), date: fullDate(date) })}
        </p>
      </div>
      {sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-3">
          <h2 className={H2}>{section.title}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="m-0 text-body leading-body">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </Frame>
  );
}
