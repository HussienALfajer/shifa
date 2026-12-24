// Slice A-10-05's contract check: every answer the tests of «الصوت», «سجل النداءات» and «حزم الصوت» use
// parses with the contract's own schema.
import {
  CallLog,
  PlayList,
  QueueVoice,
  VoiceClipList,
  VoicePackHead,
  VoicePackList,
} from '@shifa/contracts';
import { expect, it } from 'vitest';
import { clip, clipList, FAILED, OLD, pack } from './a10p-support.ts';
import { call, callLog, heardAs, playList, queueVoice } from './a10v-support.ts';

it('the voice document and the play list', () => {
  expect(QueueVoice.safeParse(queueVoice()).success).toBe(true);
  expect(QueueVoice.safeParse(queueVoice({ updatedAt: null }, { pack: null })).success).toBe(true);
  expect(PlayList.safeParse(playList()).success).toBe(true);
});

it('the call log', () => {
  const partial = call(3, { results: [heardAs(3, 'partial', 'clip_missing')] });
  expect(CallLog.safeParse(callLog([call(12), partial])).success).toBe(true);
});

it('the packs and their clips', () => {
  for (const head of [pack(), FAILED, OLD])
    expect(VoicePackHead.safeParse(head).success).toBe(true);
  expect(VoicePackList.safeParse({ items: [pack(), OLD] }).success).toBe(true);
  expect(VoiceClipList.safeParse(clipList([clip('n.47'), clip('chime')])).success).toBe(true);
});
