// The waiting-room screen `/tv` (spec A-05 criteria 17–19, 45, 47; drawing A05Tv): tier 2, a
// paired device (Android TV box, Fully Kiosk), keeps its device token in this browser's storage
// and reads its screen; without one, or once revoked, it shows the pairing code. Tier 1,
// `/tv?local=<branch>`, is the reception's second window: it draws what the reception posts on
// the branch's BroadcastChannel and reads nothing from the network.
import { useCallback, useRef, useState } from 'react';
import { useWaitingText } from '../public-frame.tsx';
import { useLocalWindow } from './local-window.ts';
import { type ScreenClientFactory, useDeviceScreen } from './screen-source.ts';
import { TvPairing } from './tv-pairing.tsx';
import { TvFrame, TvMiddle, TvScreen, TvTest } from './tv-screen.tsx';
import type { VoiceEngine } from './voice/engine.ts';
import { DEVICE_SCOPE, forgetReports, openVoiceStore } from './voice/store.ts';
import { useDeviceVoice, type VoiceParts } from './voice/use-voice.ts';

export type { ScreenClientLike } from './screen-source.ts';

/** Where the paired TV keeps its device token (this screen's only secret). */
export const TV_TOKEN_KEY = 'shifa.tv.deviceToken';

export type TvTier = { kind: 'device' } | { kind: 'local'; branchId: string };

function readToken(storage: Storage | undefined): string | null {
  try {
    return storage?.getItem(TV_TOKEN_KEY) ?? null;
  } catch {
    return null;
  }
}

function writeToken(storage: Storage | undefined, token: string | null) {
  try {
    if (token === null) storage?.removeItem(TV_TOKEN_KEY);
    else storage?.setItem(TV_TOKEN_KEY, token);
  } catch {
    // Storage refused (a private window): the TV pairs again after a reload.
  }
}

function Device({
  token,
  createClient,
  origin,
  onRevoked,
  parts,
}: {
  token: string;
  createClient: ScreenClientFactory | undefined;
  origin: string | undefined;
  onRevoked: () => void;
  parts: VoiceParts | undefined;
}) {
  const t = useWaitingText();
  const engine = useRef<VoiceEngine | null>(null);
  const onSoundTest = useCallback(() => {
    engine.current?.test();
  }, []);
  const screen = useDeviceScreen({ token, createClient, origin, onRevoked, onSoundTest });
  const voice = useDeviceVoice({ state: screen.state, token, listKey: screen.voiceKey, parts });
  engine.current = voice.engine;
  if (!screen.state) {
    return (
      <TvFrame label={t('tvRegion')}>
        {screen.failed ? (
          <TvMiddle title={t('tvOfflineStartTitle')} text={t('tvOfflineStartText')} />
        ) : (
          <div className="flex-1" />
        )}
        {screen.test && <TvTest label={t('tvTest')} />}
      </TvFrame>
    );
  }
  return (
    <TvScreen
      state={screen.state}
      polling={screen.connection === 'polling'}
      failed={screen.failed}
      test={screen.test}
      voice={voice.view}
    />
  );
}

function Local({ branchId, parts }: { branchId: string; parts: VoiceParts | undefined }) {
  const t = useWaitingText();
  const { screen, test, voice } = useLocalWindow(branchId, parts);
  if (!screen) {
    return (
      <TvFrame label={t('tvRegion')}>
        <TvMiddle title={t('tvRegion')} text={t('tvLocalWaiting')} />
        {test && <TvTest label={t('tvTest')} />}
      </TvFrame>
    );
  }
  return <TvScreen state={screen} polling={false} failed={false} test={test} voice={voice} />;
}

export function TvApp({
  tier,
  storage,
  createClient,
  origin,
  voiceParts,
}: {
  tier: TvTier;
  /** Where the device token is kept (`localStorage` on the device). */
  storage?: Storage;
  createClient?: ScreenClientFactory;
  /** The page's origin, for the socket and the pairing QR (`location.origin` by default). */
  origin?: string;
  /** What a test puts in the place of the browser's sound and storage. */
  voiceParts?: VoiceParts;
}) {
  const t = useWaitingText();
  const [token, setToken] = useState(() => readToken(storage));
  const [revoked, setRevoked] = useState(false);
  const storeOf = voiceParts?.store;
  const onRevoked = useCallback(() => {
    writeToken(storage, null);
    setRevoked(true);
    setToken(null);
    void forgetReports((storeOf ?? openVoiceStore)(), DEVICE_SCOPE);
  }, [storage, storeOf]);
  const onPaired = useCallback(
    (next: string) => {
      writeToken(storage, next);
      setRevoked(false);
      setToken(next);
    },
    [storage],
  );

  if (tier.kind === 'local') return <Local branchId={tier.branchId} parts={voiceParts} />;
  if (token === null) {
    return (
      <TvFrame label={t('tvRegion')}>
        <TvPairing revoked={revoked} origin={origin ?? location.origin} onPaired={onPaired} />
      </TvFrame>
    );
  }
  return (
    <Device
      token={token}
      createClient={createClient}
      origin={origin}
      onRevoked={onRevoked}
      parts={voiceParts}
    />
  );
}
