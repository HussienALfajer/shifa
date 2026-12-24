// «استمع» on «الصوت» (slice A-10-05; spec A-10 criterion 37): a room's phrase, or a full call put together
// by the same function as the TV's, from the clips clinics may hear now.
import { type AnnouncedCall, announcement } from '@shifa/contracts';
import { useToast } from '@shifa/ui';
import { useShell } from '../../providers.tsx';
import { loadClip, useVoiceClips } from '../data.ts';
import { type Sound, usePlayer } from '../player.ts';
import { useVoiceText } from '../text.ts';

export interface Listen {
  /** The clips are known: something can be heard. */
  ready: boolean;
  /** `full`, or a room's id. */
  playing: string | null;
  durationMs: number | null;
  has: (key: string) => boolean;
  phrase: (roomId: string, key: string, volume: number) => void;
  call: (call: AnnouncedCall, volume: number) => void;
  stop: () => void;
}

export function useListen(tenantId: string, branchId: string, version: string | null): Listen {
  const text = useVoiceText();
  const toast = useToast();
  const { shell } = useShell();
  const clips = useVoiceClips(tenantId, branchId, version).data?.clips;
  const player = usePlayer(() => {
    toast.show({ title: text('listenFailed'), type: 'error' });
  });
  const has = (key: string) => clips !== undefined && Object.hasOwn(clips, key);
  const sounds = (keys: readonly { key: string; afterMs: number }[]): Sound[] =>
    keys.flatMap(({ key, afterMs }) => {
      const sha256 = clips?.[key]?.sha256;
      return sha256 === undefined
        ? []
        : [{ key: sha256, afterMs, load: () => loadClip(shell.api, sha256) }];
    });
  return {
    ready: clips !== undefined,
    playing: player.playing,
    durationMs: player.durationMs,
    has,
    phrase: (roomId, key, volume) => {
      player.play(roomId, sounds([{ key, afterMs: 0 }]), { volume });
    },
    call: (call, volume) => {
      player.play('full', sounds(announcement(call, has).clips), { volume });
    },
    stop: player.stop,
  };
}
