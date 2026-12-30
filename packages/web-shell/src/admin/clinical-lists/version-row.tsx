// One version of a list in «القوائم السريرية» (slices A-07-15, A-08-08): what it holds, where it comes
// from, its review and last enabling, and what can be done with it.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Badge, Button, type IconName } from '@shifa/ui';
import { fullDate } from '../../appointments/time.ts';
import { type SetupText, useSetupText } from '../../clinical/setup/text.ts';
import { dateOn } from '../../clinical/text.ts';
import {
  type ClinicalList,
  LIST_WORDS,
  type ListVersion,
  type ListVersions,
  PROFESSION_WORD,
  PROFESSIONS,
  type Profession,
  ROLE_WORD,
  waitedFor,
} from './data.ts';

function stateOf(
  { state }: ListVersion,
  list: ClinicalList,
): {
  word: Parameters<SetupText>[0];
  tone: 'warning' | 'success' | 'info' | 'neutral';
  icon: IconName;
} {
  if (state === 'pending_review') return { word: 'statePending', tone: 'warning', icon: 'clock' };
  if (state === 'reviewed') return { word: 'stateReviewed', tone: 'info', icon: 'check' };
  if (state === 'previous') return { word: 'statePrevious', tone: 'neutral', icon: 'archive' };
  return list.hidden
    ? { word: 'stateLiveHidden', tone: 'neutral', icon: 'eye-slash' }
    : { word: 'stateLive', tone: 'success', icon: 'check-circle' };
}

/** What the reviewers wrote, of each review once. */
const notesOf = ({ review, reviews }: ListVersion): string[] => [
  ...new Set([...reviews, ...(review ? [review] : [])].flatMap(({ note }) => note ?? [])),
];

/** «طبيب أسنان: … · 18/12/2026», or that it is waited for. */
function ProfessionLine({
  profession,
  version: { reviews },
}: {
  profession: Profession;
  version: ListVersion;
}) {
  const text = useSetupText();
  const by = reviews.find((r) => r.profession === profession);
  const who = text(PROFESSION_WORD[profession]);
  return (
    <span className="text-caption leading-body text-text-muted">
      {by === undefined
        ? text('professionNone', { profession: who })
        : text('professionBy', {
            profession: who,
            name: by.reviewerName,
            date: fullDate(by.reviewedOn),
          })}
    </span>
  );
}

export type Open =
  | { kind: 'review'; version: ListVersion; profession: Profession | null }
  | { kind: 'browse'; version: string }
  | { kind: 'enable'; version: ListVersion }
  | { kind: 'hide' }
  | null;

export function VersionRow({
  version,
  read,
  compared,
  diffOpen,
  blocked,
  onDiff,
  onOpen,
}: {
  version: ListVersion;
  read: ListVersions;
  compared: string | null;
  diffOpen: boolean;
  /** Not to be enabled yet: another list comes first. */
  blocked: boolean;
  onDiff: () => void;
  onOpen: (open: Open) => void;
}) {
  const text = useSetupText();
  const { version: name, count, source, codeSystem, review, enabled } = version;
  const { list } = read;
  const look = stateOf(version, list);
  const origin =
    source === 'common_references'
      ? text('sourceReferences')
      : list.key === 'consent_texts'
        ? text('sourceTexts')
        : codeSystem === null
          ? text('sourceNames')
          : text('sourceNamesOver', { system: codeSystem });
  const reviewed = (by: NonNullable<typeof review>) => {
    const facts = { name: by.reviewerName, date: fullDate(by.reviewedOn) };
    return by.reviewerRole === null
      ? text('reviewBy', facts)
      : text('reviewByRole', { ...facts, role: text(ROLE_WORD[by.reviewerRole]) });
  };
  return (
    <li
      data-testid={`version-${name}`}
      className="flex flex-wrap items-start gap-3 border-t border-border-default py-4 first:border-t-0"
    >
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 text-data leading-body">
          <bdi dir="ltr" className="font-mono font-semibold">
            {name}
          </bdi>
          <span>{text(LIST_WORDS[list.key].count, { count })}</span>
          <Badge size="sm" tone={look.tone} icon={look.icon}>
            {text(look.word)}
          </Badge>
        </span>
        <span className="text-caption leading-body text-text-muted">{origin}</span>
        {list.key === 'consent_texts' ? (
          PROFESSIONS.map((p) => <ProfessionLine key={p} profession={p} version={version} />)
        ) : (
          <span className="text-caption leading-body text-text-muted">
            {review === null ? text('reviewNone') : reviewed(review)}
          </span>
        )}
        {notesOf(version).map((note) => (
          <span key={note} className="text-caption leading-body text-text-muted">
            {note}
          </span>
        ))}
        {enabled !== null && (
          <span className="text-caption leading-body text-text-muted">
            {text('enabledBy', {
              name: enabled.byName,
              date: dateOn(enabled.at, DEFAULT_TIME_ZONE),
              reason: enabled.reason,
            })}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {compared !== null && (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={diffOpen}
            aria-label={text('diffOf', { version: name })}
            onClick={onDiff}
          >
            {text('diff')}
          </Button>
        )}
        {waitedFor(list.key, version).map((profession) => (
          <Button
            key={profession}
            variant="secondary"
            size="sm"
            startIcon="pencil"
            aria-label={text(`reviewOf_${profession}`, { version: name })}
            onClick={() => {
              onOpen({ kind: 'review', version, profession });
            }}
          >
            {text(`reviewAs_${profession}`)}
          </Button>
        ))}
        {review === null && list.key !== 'consent_texts' && (
          <Button
            variant="secondary"
            size="sm"
            startIcon="pencil"
            aria-label={text('reviewOf', { version: name })}
            onClick={() => {
              onOpen({ kind: 'review', version, profession: null });
            }}
          >
            {text('review')}
          </Button>
        )}
        {review !== null && !blocked && (version.state !== 'live' || list.hidden) && (
          <Button
            variant="primary"
            size="sm"
            startIcon="check"
            aria-label={text('enableOf', { version: name })}
            onClick={() => {
              onOpen({ kind: 'enable', version });
            }}
          >
            {text('enable')}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          startIcon="eye"
          aria-label={text('browseOf', { version: name })}
          onClick={() => {
            onOpen({ kind: 'browse', version: name });
          }}
        >
          {text('browse')}
        </Button>
      </div>
    </li>
  );
}
