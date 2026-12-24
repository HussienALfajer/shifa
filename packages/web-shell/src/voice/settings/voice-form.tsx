// The body of «الصوت» (slice A-10-05; drawing `A10Voice`; spec A-10 criteria 25–30, 36–39): one document,
// changed here as a patch and saved whole. What somebody else saves meanwhile arrives by itself: it
// is taken where this page changed nothing, and asked about where it did.
import type { VoiceSettings } from '@shifa/contracts';
import { Callout } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { wallClock } from '../../appointments/time.ts';
import { Leave } from '../../clinical/leave.tsx';
import { SaveBar } from '../../clinical/printing/save-bar.tsx';
import { useShell } from '../../providers.tsx';
import { type QueueVoice, saveVoice, type VoiceRead, voiceKey } from '../data.ts';
import { useVoiceText } from '../text.ts';
import { CallCard } from './call-card.tsx';
import { volumeNow } from './day-bar.tsx';
import {
  changed,
  draftOf,
  type Patch,
  patchRoom,
  patchScreen,
  periodProblems,
  saveBody,
} from './draft.ts';
import { PeriodsCard } from './periods-card.tsx';
import { RoomsCard } from './rooms-card.tsx';
import { BeforeCard, ScreensCard } from './screens-card.tsx';
import { staleLines } from './stale.ts';
import { StaleCard } from './stale-card.tsx';
import { useListen } from './use-listen.ts';

type Ended = 'saved' | 'noAnswer' | 'refused' | null;

export function VoiceForm({
  tenantId,
  branchId,
  voice,
  zone,
  now,
  readOnly,
  onUnsaved,
}: {
  tenantId: string;
  branchId: string;
  voice: QueueVoice;
  zone: string;
  now: number;
  /** Offline or a support session. */
  readOnly: boolean;
  /** Changes are held here, or no more. */
  onUnsaved: (held: boolean) => void;
}) {
  const text = useVoiceText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  /** The changes, and the document they were made on. */
  const [edit, setEdit] = useState<{ patch: Patch; basis: VoiceSettings } | null>(null);
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState<Ended>(null);
  const listen = useListen(tenantId, branchId, voice.pack?.version ?? null);

  const latest = voice.settings;
  const lines =
    edit && edit.basis.updatedAt !== latest.updatedAt
      ? staleLines(edit.basis, latest, edit.patch)
      : [];
  const stale = edit !== null && lines.length > 0;
  const basis = stale ? edit.basis : latest;
  const patch = edit ? (stale ? edit.patch : changed(latest, edit.patch)) : null;
  const dirty = patch !== null;
  const told = useRef(onUnsaved);
  told.current = onUnsaved;
  useEffect(() => {
    told.current(dirty);
    return () => {
      told.current(false);
    };
  }, [dirty]);
  const draft = draftOf(basis, patch ?? {});
  const locked = readOnly || busy || stale || !latest.allowed.includes('save');
  const problems = periodProblems(draft.periods);
  const noPack = voice.pack === null;
  const speaking = draft.screens.filter((s) => s.speaks);
  const silentRooms = draft.rooms.filter((r) => r.phraseKey === null).length;
  const phraseText = (key: string) => voice.phrases.find((p) => p.key === key)?.text ?? key;

  const put = (next: Patch) => {
    const left = changed(basis, next);
    setEdit(left && { patch: left, basis });
    setEnded(null);
  };
  const hold = (read: QueueVoice) => {
    const held: VoiceRead = { kind: 'voice', voice: read };
    queryClient.setQueryData(voiceKey(tenantId, branchId), held);
  };
  const save = async () => {
    if (patch === null) return;
    setBusy(true);
    setEnded(null);
    let on = basis;
    let outcome = await saveVoice(shell.api, saveBody(branchId, on, patch));
    // Saved by another in a way that changes nothing on this page: sent again over theirs.
    if (outcome.kind === 'stale' && staleLines(on, outcome.settings, patch).length === 0) {
      on = outcome.settings;
      outcome = await saveVoice(shell.api, saveBody(branchId, on, patch));
    }
    setBusy(false);
    if (outcome.kind === 'saved') {
      hold(outcome.voice);
      setEdit(null);
      setEnded('saved');
    } else if (outcome.kind === 'stale') {
      setEdit({ patch, basis: on });
      hold({ ...voice, settings: outcome.settings });
    } else {
      setEnded(outcome.kind);
      if (outcome.kind === 'refused')
        void queryClient.invalidateQueries({ queryKey: voiceKey(tenantId, branchId) });
    }
  };

  const fix = [...problems.values()];
  return (
    <>
      <Leave dirty={dirty} />
      {ended === 'saved' && (
        <Callout tone="success" title={text('savedTitle')} data-testid="voice-saved">
          {text('savedText')}
        </Callout>
      )}
      {(ended === 'noAnswer' || ended === 'refused') && (
        <Callout tone="danger" icon="warning" title={text('failedSaveTitle')}>
          {text(ended === 'noAnswer' ? 'failedSaveText' : 'refusedSaveText')}
        </Callout>
      )}
      {noPack && (
        <Callout tone="info" title={text('noPackTitle')} data-testid="voice-no-pack">
          {text('noPackText')}
        </Callout>
      )}
      {!noPack && draft.enabled && speaking.length === 0 && (
        <Callout tone="warning" title={text('noneSpeaksTitle')} data-testid="voice-none-speaks">
          {text('noneSpeaksText')}
        </Callout>
      )}
      {speaking.length > 1 && (
        <Callout
          tone="warning"
          title={text('manySpeakTitle', { count: speaking.length })}
          data-testid="voice-many-speak"
        >
          {text('manySpeakText')}
        </Callout>
      )}
      {draft.enabled && silentRooms > 0 && (
        <Callout
          tone="warning"
          title={text('noPhraseTitle', { count: silentRooms })}
          data-testid="voice-no-phrase"
        >
          {text('noPhraseText')}
        </Callout>
      )}
      {stale && (
        <StaleCard
          lines={lines}
          time={latest.updatedAt === null ? '' : wallClock(latest.updatedAt, zone)}
          phraseText={phraseText}
          onKeep={() => {
            const left = changed(latest, edit.patch);
            setEdit(left && { patch: left, basis: latest });
          }}
          onTake={() => {
            setEdit(null);
          }}
        />
      )}
      <CallCard
        draft={draft}
        put={(change) => {
          put({ ...patch, ...change });
        }}
        locked={locked}
        noPack={noPack}
        listen={listen}
      />
      <PeriodsCard
        draft={draft}
        put={(change) => {
          put({ ...patch, ...change });
        }}
        locked={locked}
        applies={voice.now}
        zone={zone}
        now={now}
      />
      <RoomsCard
        draft={draft}
        phrases={voice.phrases}
        locked={locked}
        listen={listen}
        onSet={(rooms) => {
          put(
            Object.entries(rooms).reduce<Patch>(
              (sum, [roomId, phraseKey]) => patchRoom(sum, roomId, phraseKey),
              patch ?? {},
            ),
          );
        }}
      />
      <ScreensCard
        draft={draft}
        volume={mutedNow(voice, now) ? null : volumeNow(draft, zone, now).volume}
        locked={locked}
        zone={zone}
        onSet={(screen, set) => {
          put(patchScreen(patch ?? {}, screen, set));
        }}
      />
      <BeforeCard />
      {patch !== null && !stale && (
        <SaveBar
          busy={busy}
          blocked={locked || problems.size > 0}
          fix={
            fix.length === 0
              ? null
              : text(fix.includes('periods_overlap') ? 'fixOverlap' : 'fixPeriods')
          }
          notice={null}
          onDiscard={() => {
            setEdit(null);
            setEnded(null);
          }}
          onSave={() => void save()}
        />
      )}
    </>
  );
}

const mutedNow = ({ now: applies }: QueueVoice, now: number) =>
  applies.source === 'mute' && applies.until !== null && Date.parse(applies.until) > now;
