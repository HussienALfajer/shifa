// «النسخ» of «حزم الصوت» (slice A-10-05; drawing `A10VoicePacks`, approved 2026-12-24; spec A-10 criteria
// 8, 11, 45): each version with its state, how many screens run it, what the machine found wrong
// with it, and the way back to one published before.
import { voiceClip } from '@shifa/contracts';
import type { VoicePacksKey } from '@shifa/i18n';
import { Badge, type BadgeTone, Button, cn, Icon, type IconName } from '@shifa/ui';
import { Panel } from '../../clinical/panel.tsx';
import { type PacksText, usePacksText, type VoicePack } from './data.ts';
import { clipName, dateSaid, megabytes, PROBLEM_WORD } from './words.ts';

const LOOK: Record<VoicePack['state'], { word: VoicePacksKey; tone: BadgeTone; icon: IconName }> = {
  checking: { word: 'stateChecking', tone: 'info', icon: 'clock' },
  failed: { word: 'stateFailed', tone: 'danger', icon: 'x-circle' },
  in_review: { word: 'stateReview', tone: 'brand', icon: 'clock' },
  ready: { word: 'stateReady', tone: 'brand', icon: 'check' },
  published: { word: 'statePublished', tone: 'success', icon: 'check-circle' },
  superseded: { word: 'stateSuperseded', tone: 'neutral', icon: 'archive' },
};

/** Problems shown by name; the rest are counted. */
const SHOWN = 8;

/** «الرقم 47»: a bare number beside a fault reads as a count. */
const problemOf = (text: PacksText, key: string) => {
  const name = clipName(text, { key, text: voiceClip(key)?.text ?? key });
  return /^\d+$/.test(name) ? text('numberNamed', { name }) : name;
};

export function Problems({ checks }: { checks: VoicePack['checks'] }) {
  const text: PacksText = usePacksText();
  return (
    <ul
      data-testid="pack-problems"
      className="m-0 flex list-none flex-col gap-1 p-0 text-data leading-body"
    >
      {checks.slice(0, SHOWN).map(({ key, problem }) => (
        <li key={`${key} ${problem}`} className="flex items-start gap-2">
          <span className="text-status-danger-fg">
            <Icon name="x-circle" />
          </span>
          <span className="min-w-0">
            <b className="font-semibold">{problemOf(text, key)}</b>: {text(PROBLEM_WORD[problem])}
          </span>
        </li>
      ))}
      {checks.length > SHOWN && <li>{text('checksMore', { count: checks.length - SHOWN })}</li>}
    </ul>
  );
}

export function VersionsCard({
  packs,
  openId,
  onOpen,
  onRestore,
}: {
  packs: readonly VoicePack[];
  /** The version listened to under this card. */
  openId: string | null;
  onOpen: (pack: VoicePack) => void;
  onRestore: (pack: VoicePack) => void;
}) {
  const text = usePacksText();
  return (
    <Panel data-testid="pack-versions" title={text('versions')} caption={text('versionsText')}>
      <ul className="m-0 flex list-none flex-col p-0">
        {packs.map((pack) => {
          const { word, tone, icon } = LOOK[pack.state];
          return (
            <li
              key={pack.id}
              data-testid={`pack-${pack.version}`}
              data-state={pack.state}
              className={cn(
                'flex flex-wrap items-start gap-3 border-t border-border-default py-3 first:border-t-0',
                pack.id === openId && 'rounded-input bg-selection-subtle px-3',
              )}
            >
              <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2 text-data leading-body">
                  <bdi dir="ltr" className="font-mono font-semibold">
                    {pack.version}
                  </bdi>
                  <span>
                    {text('clips', { count: pack.clipCount })} ·{' '}
                    {text('size', { size: megabytes(pack.bytes) })}
                  </span>
                  <Badge size="sm" tone={tone} icon={icon}>
                    {text(word)}
                  </Badge>
                </span>
                <span className="text-caption leading-body text-text-muted">
                  {text('uploadedAt', { date: dateSaid(pack.uploadedAt), name: pack.uploadedBy })}
                  {pack.publishedAt !== null && (
                    <> · {text('publishedAt', { date: dateSaid(pack.publishedAt) })}</>
                  )}
                </span>
                {(pack.state === 'published' || pack.screens > 0) && (
                  <span className="text-caption leading-body text-text-muted">
                    {text('screens', { count: pack.screens })}
                  </span>
                )}
                {pack.state === 'failed' && <Problems checks={pack.checks} />}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {pack.allowed.includes('review') && pack.id !== openId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      onOpen(pack);
                    }}
                  >
                    {text('open')}
                    <span className="sr-only">: {pack.version}</span>
                  </Button>
                )}
                {pack.allowed.includes('restore') && (
                  <Button
                    variant="ghost"
                    size="sm"
                    startIcon="arrow-back"
                    onClick={() => {
                      onRestore(pack);
                    }}
                  >
                    {text('restore')}
                    <span className="sr-only">: {pack.version}</span>
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
