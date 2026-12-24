// «الشاشات التي تتكلّم» and «قبل أول يوم» on «الصوت» (slice A-10-05; drawing `A10Voice`; spec A-10 criteria
// 26, 29): each paired screen and the reception's own window speaks or only shows, with its
// correction and what the room hears now; and what to do once on the screens themselves.
import { correctedVolume, VOICE_RULES, type VoiceScreen } from '@shifa/contracts';
import { NumberInput, SoundState, Switch } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { wallClock } from '../../appointments/time.ts';
import { Panel } from '../../clinical/panel.tsx';
import { useVoiceText } from '../text.ts';
import { correctionOf, type Draft } from './draft.ts';

function ScreenSound({
  screen,
  enabled,
  zone,
}: {
  screen: VoiceScreen;
  enabled: boolean;
  zone: string;
}) {
  const text = useVoiceText();
  if (!screen.speaks) return <SoundState state="show_only" />;
  if (!enabled) return <SoundState state="off" />;
  const { state, percent, until } = screen.sound;
  // What was said before this page's change no longer holds.
  if (state === 'show_only' || state === 'off') return <SoundState state="unknown" />;
  return (
    <SoundState
      state={state}
      percent={percent ?? undefined}
      until={until === null ? undefined : wallClock(until, zone)}
      label={state === 'unknown' && screen.screenId === null ? text('windowClosed') : undefined}
    />
  );
}

/** What is half typed stays in the field («3» on the way to «30»); it is in tens once left. */
function Correction({
  value,
  disabled,
  onValue,
}: {
  value: number;
  disabled: boolean;
  onValue: (correction: number) => void;
}) {
  const text = useVoiceText();
  const [half, setHalf] = useState<{ typed: number | null } | null>(null);
  return (
    <div
      className="min-w-0"
      onBlur={() => {
        setHalf(null);
      }}
    >
      <NumberInput
        className="min-w-0 max-w-(--shifa-width-60)"
        label={text('correction')}
        unit="%"
        min={-VOICE_RULES.correctionMax}
        max={VOICE_RULES.correctionMax}
        step={VOICE_RULES.step}
        value={half === null ? value : half.typed}
        disabled={disabled}
        onValueChange={(typed) => {
          const correction = correctionOf(typed);
          setHalf(correction === typed ? null : { typed });
          onValue(correction);
        }}
      />
    </div>
  );
}

export function ScreensCard({
  draft,
  volume,
  locked,
  zone,
  onSet,
}: {
  draft: Draft;
  /** What applies now on the page; null is silent. */
  volume: number | null;
  locked: boolean;
  zone: string;
  onSet: (screen: VoiceScreen, set: Partial<{ speaks: boolean; correction: number }>) => void;
}) {
  const text = useVoiceText();
  const { screens, enabled } = draft;
  return (
    <Panel
      data-testid="voice-screens"
      title={text('screensTitle')}
      caption={text('screensText')}
      action={
        <Link to="/settings/screens" className="text-data font-medium text-brand-primary">
          {text('screensLink')}
        </Link>
      }
    >
      {!screens.some((s) => s.screenId !== null) && (
        <p className="m-0 flex flex-col gap-1 text-data leading-body">
          <b className="font-semibold">{text('screensNone')}</b>
          <span className="text-text-muted">{text('screensNoneText')}</span>
        </p>
      )}
      <ul className="m-0 flex list-none flex-col p-0">
        {screens.map((screen) => {
          const name = screen.name ?? text('window');
          const heard = correctedVolume(volume, screen.correction);
          return (
            <li
              key={screen.screenId ?? 'window'}
              aria-label={name}
              data-testid="voice-screen"
              className="grid items-center gap-x-5 gap-y-2 border-t border-border-default py-3 max-sm:grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
            >
              <span className="flex min-w-0 flex-col items-start gap-1">
                <b className="text-body leading-heading font-semibold break-words">{name}</b>
                <ScreenSound screen={screen} enabled={enabled} zone={zone} />
              </span>
              <Switch
                checked={screen.speaks}
                disabled={locked}
                onCheckedChange={(speaks) => {
                  onSet(screen, { speaks });
                }}
              >
                <span className="sr-only">{name}: </span>
                {text(screen.speaks ? 'speaks' : 'showsOnly')}
              </Switch>
              <Correction
                value={screen.correction}
                disabled={locked || !screen.speaks}
                onValue={(correction) => {
                  onSet(screen, { correction });
                }}
              />
              <span className="flex min-w-0 flex-col gap-1 text-data leading-body">
                {screen.speaks && enabled && (
                  <span data-testid="voice-heard">
                    {heard === null
                      ? text('silentNow')
                      : text(screen.sound.state === 'on' ? 'heardNow' : 'heardWill', {
                          volume: heard,
                        })}
                  </span>
                )}
                {screen.screenId === null && (
                  <span className="text-caption text-text-muted">{text('windowOffline')}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

const STEPS = ['stepTv', 'stepKiosk', 'stepChrome', 'stepListen'] as const;

export function BeforeCard() {
  const text = useVoiceText();
  return (
    <Panel data-testid="voice-before" title={text('beforeTitle')}>
      <ol className="m-0 list-decimal space-y-2 ps-5 text-data leading-body">
        {STEPS.map((step) => (
          <li key={step}>{text(step)}</li>
        ))}
      </ol>
    </Panel>
  );
}
