// What the reception and its second window say to each other (tier 1; slices A-05-12 and A-10-04), on
// the branch's BroadcastChannel in this browser: numbers, labels and sound only, nothing of a
// patient. From the window: `hello` on opening and every 10 s, `want-clips` once, `report` (what it
// did with the calls, and its sound). From the reception: `state`, `clips` (what it may play),
// `test`, `reported` (the server took these results) and `ask` (say it again: the server is back).
import type { CallReport, PlayList, ScreenState, SoundReport } from '@shifa/contracts';
import { isPlayList, isScreenState } from './tv/tv-model.ts';

export const localChannelName = (branchId: string) => `shifa-tv:${branchId}`;

/** What the window did with the calls, and how it sounds. */
export interface WindowReport {
  results: CallReport[];
  sound: SoundReport;
}

export type LocalMessage =
  | { type: 'hello' }
  | { type: 'want-clips' }
  | ({ type: 'report' } & WindowReport)
  | { type: 'state'; screen: ScreenState }
  | { type: 'clips'; list: PlayList }
  | { type: 'test'; sound: boolean }
  | { type: 'reported'; callIds: string[] }
  | { type: 'ask' };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export function parseLocal(data: unknown): LocalMessage | null {
  if (!isObject(data)) return null;
  switch (data['type']) {
    case 'hello':
    case 'want-clips':
    case 'ask':
      return { type: data['type'] };
    case 'test':
      return { type: 'test', sound: data['sound'] === true };
    case 'state':
      return isScreenState(data['screen']) ? { type: 'state', screen: data['screen'] } : null;
    case 'clips':
      return isPlayList(data['list']) ? { type: 'clips', list: data['list'] } : null;
    case 'reported': {
      const { callIds } = data;
      return Array.isArray(callIds) && callIds.every((id) => typeof id === 'string')
        ? { type: 'reported', callIds }
        : null;
    }
    case 'report': {
      const { results, sound } = data;
      // The server checks both again; here only that they are what they say.
      if (!Array.isArray(results) || !isObject(sound)) return null;
      return {
        type: 'report',
        results: results as CallReport[],
        sound: sound as unknown as SoundReport,
      };
    }
    default:
      return null;
  }
}

/** The branch's channel in this browser, or null where there is none. */
export class LocalBus {
  readonly #channel: BroadcastChannel;

  private constructor(channel: BroadcastChannel) {
    this.#channel = channel;
  }

  static open(branchId: string, onMessage?: (message: LocalMessage) => void): LocalBus | null {
    if (typeof BroadcastChannel === 'undefined') return null;
    const channel = new BroadcastChannel(localChannelName(branchId));
    if (onMessage) {
      channel.onmessage = (event: MessageEvent) => {
        const message = parseLocal(event.data);
        if (message) onMessage(message);
      };
    }
    return new LocalBus(channel);
  }

  post(message: LocalMessage): void {
    this.#channel.postMessage(message);
  }

  close(): void {
    this.#channel.close();
  }
}
