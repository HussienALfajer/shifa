// «النداء الصوتي» on «الصوت» (slice A-10-05; drawing `A10Voice`, approved 2026-12-24; spec A-10 criteria
// 25, 29, 30, 37): the switch, closed until a pack is published; once or twice; the general volume;
// and a full call heard from this device before anything is saved.
import { numberWords, voiceClip } from '@shifa/contracts';
import { Icon, PlayButton, SegmentedControl, Switch, VolumeSlider } from '@shifa/ui';
import { type ReactNode, useId } from 'react';
import { Panel } from '../../clinical/panel.tsx';
import { useVoiceText } from '../text.ts';
import type { Draft, Patch } from './draft.ts';
import type { Listen } from './use-listen.ts';

/** The number of the sample call. */
export const SAMPLE_NUMBER = 12;

function Setting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-border-default py-2 sm:flex-row sm:items-center sm:gap-4">
      <span aria-hidden="true" className="w-(--shifa-width-37-5) shrink-0 text-data font-medium">
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function CallCard({
  draft,
  put,
  locked,
  noPack,
  listen,
}: {
  draft: Draft;
  put: (change: Patch) => void;
  locked: boolean;
  noPack: boolean;
  listen: Listen;
}) {
  const text = useVoiceText();
  const why = useId();
  const phraseKey = draft.rooms.find((r) => r.phraseKey !== null)?.phraseKey ?? null;
  const said = text(phraseKey === null ? 'sampleLook' : 'sample', {
    number: numberWords(SAMPLE_NUMBER),
    place: phraseKey === null ? '' : (voiceClip(phraseKey)?.text ?? ''),
  });
  return (
    <Panel
      data-testid="voice-call"
      title={text('callTitle')}
      caption={text('callText')}
      action={
        <Switch
          checked={draft.enabled}
          // Without a pack it cannot be switched on; one that is on can always be switched off.
          disabled={locked || (noPack && !draft.enabled)}
          onCheckedChange={(enabled) => {
            put({ enabled });
          }}
        >
          <span className="sr-only">{text('callTitle')}: </span>
          {text(draft.enabled ? 'on' : 'off')}
        </Switch>
      }
    >
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col">
          <Setting label={text('times')}>
            <SegmentedControl
              aria-label={text('times')}
              value={String(draft.times)}
              disabled={locked}
              items={[
                { value: '1', label: text('once') },
                { value: '2', label: text('twice') },
              ]}
              onValueChange={(value) => {
                put({ times: Number(value) });
              }}
            />
          </Setting>
          <Setting label={text('general')}>
            <VolumeSlider
              label={text('general')}
              value={draft.volume}
              disabled={locked}
              onValueChange={(volume) => {
                put({ volume });
              }}
            />
          </Setting>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <p
            data-testid="voice-sample"
            className="m-0 flex items-center gap-3 rounded-control bg-selection-subtle px-4 py-3 text-body leading-body font-semibold"
          >
            <Icon name="volume-loud" />
            <span className="min-w-0">
              {draft.times === 2 ? text('sampleTwice', { said }) : said}
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <PlayButton
              playing={listen.playing === 'full'}
              durationMs={listen.durationMs ?? undefined}
              label={text('listenFull')}
              disabled={!listen.ready}
              aria-describedby={why}
              onPlay={() => {
                listen.call(
                  { ticketNumber: SAMPLE_NUMBER, phraseKey, times: draft.times },
                  draft.volume,
                );
              }}
              onStop={listen.stop}
            />
            <span id={why} className="min-w-0 flex-1 text-caption leading-body text-text-muted">
              {text(noPack ? 'listenClosed' : 'listenHere')}
            </span>
          </div>
        </div>
      </div>
      <p className="m-0 text-caption leading-body text-text-muted">{text('madeByComputer')}</p>
    </Panel>
  );
}
