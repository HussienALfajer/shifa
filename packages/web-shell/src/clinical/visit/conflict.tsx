// A section changed on two devices (slice A-07-11; `A07Visit` state `conflict`; spec A-07 criterion
// 31): both texts side by side, nothing merged, and the doctor keeps one.
import { Button } from '@shifa/ui';
import { type Visit } from '../data.ts';
import { momentOn, sectionTitle, useClinicalText } from '../text.ts';
import type { NoteConflict } from './note-saver.ts';

function Side({
  title,
  text,
  mine,
  onKeep,
  keep,
  keepLabel,
}: {
  title: string;
  text: string;
  mine: boolean;
  onKeep: () => void;
  keep: string;
  keepLabel: string;
}) {
  const words = useClinicalText();
  return (
    <div
      className={`flex min-w-0 flex-col gap-2 rounded-control border p-3 ${mine ? 'border-brand-primary' : 'border-border-strong'}`}
    >
      <h4 className="m-0 text-caption leading-heading font-semibold text-text-muted">{title}</h4>
      {text.trim() === '' ? (
        <p className="m-0 flex-1 text-body leading-body text-text-muted">
          {words('conflictEmpty')}
        </p>
      ) : (
        <p dir="auto" className="m-0 flex-1 text-body leading-body break-words whitespace-pre-wrap">
          {text}
        </p>
      )}
      <div>
        <Button
          variant={mine ? 'primary' : 'secondary'}
          size="sm"
          aria-label={keepLabel}
          onClick={onKeep}
        >
          {keep}
        </Button>
      </div>
    </div>
  );
}

export function SectionConflict({
  visit,
  linkId,
  mine,
  server,
  onKeepMine,
  onKeepServer,
}: {
  visit: Visit;
  linkId: string;
  mine: string;
  server: NoteConflict['server'];
  onKeepMine: () => void;
  onKeepServer: () => void;
}) {
  const text = useClinicalText();
  const section = sectionTitle(text, linkId);
  const time = server.savedAt === null ? null : momentOn(server.savedAt, visit);
  let saved = text('conflictServerPlain');
  if (time !== null)
    saved =
      server.byName === null
        ? text('conflictServer', { time })
        : text('conflictServerBy', { time, name: server.byName });
  return (
    <div
      role="group"
      aria-label={section}
      data-testid={`conflict-${linkId}`}
      className="flex flex-col gap-3 border-t border-border-default py-4 first:border-t-0"
    >
      <h3 className="m-0 text-data leading-heading font-semibold">{section}</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <Side
          mine
          title={text('conflictMine')}
          text={mine}
          keep={text('keepMine')}
          keepLabel={text('keepMineOf', { section })}
          onKeep={onKeepMine}
        />
        <Side
          mine={false}
          title={saved}
          text={server.text}
          keep={text('keepServer')}
          keepLabel={text('keepServerOf', { section })}
          onKeep={onKeepServer}
        />
      </div>
    </div>
  );
}
