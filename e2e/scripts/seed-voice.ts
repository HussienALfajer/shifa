// The voice calling journeys' pack and settings (slice A-10-04), made through the real API: the
// super admin sends a pack of tones in chunks, waits for the machine's check, marks what a
// publishing needs and publishes it; the clinic's owner gives the doctor a room with a ready phrase
// and switches the voice on. No voice and no engine: the clips are short tones (@shifa/voice-pack).
import { createHash } from 'node:crypto';
import type { Page } from '@playwright/test';
import {
  type QueueCard,
  type QueueToday,
  type QueueVoice,
  REQUIRED_VOICE_CLIPS,
  type Room,
  type Upload,
  VOICE_PACK_RULES,
  type VoiceClipList,
  type VoicePackHead,
  type VoicePackList,
} from '@shifa/contracts';
import { tonePack } from '@shifa/voice-pack/testing';
import { expectCall } from '../support/page.ts';
import { type A05World, command } from './seed-a05.ts';

const PACKS = '/platform/voice-packs';

/** One chunk as the browser would send it: raw bytes, same origin. */
async function sendChunk(page: Page, path: string, bytes: Buffer): Promise<void> {
  const status = await page.evaluate(
    async ({ path, base64 }) => {
      const body = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const res = await fetch(`/api${path}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/octet-stream' },
        body,
      });
      return res.status;
    },
    { path, base64: bytes.toString('base64') },
  );
  if (status !== 200) throw new Error(`PUT ${path} answered ${String(status)}`);
}

/** Publishes a pack of tones from a super admin's page. */
export async function publishTones(page: Page, version: string): Promise<void> {
  const archive = tonePack(version);
  const { uploadId } = await expectCall<Upload>(page, 200, 'POST', `${PACKS}/uploads`, {
    size: archive.length,
    sha256: createHash('sha256').update(archive).digest('hex'),
  });
  const { chunkBytes } = VOICE_PACK_RULES;
  for (let at = 0; at < archive.length; at += chunkBytes) {
    const path = `${PACKS}/uploads/${uploadId}/chunks/${String(at)}`;
    await sendChunk(page, path, archive.subarray(at, at + chunkBytes));
  }
  const { id } = await expectCall<VoicePackHead>(
    page,
    202,
    'POST',
    `${PACKS}/uploads/${uploadId}/commit`,
    {},
  );
  const head = async () => {
    const { items } = await expectCall<VoicePackList>(page, 200, 'GET', PACKS);
    const found = items.find((p) => p.id === id);
    if (!found) throw new Error('the pack is not listed');
    return found;
  };
  for (let tries = 0; (await head()).state === 'checking'; tries += 1) {
    if (tries > 60) throw new Error('the pack is still checked');
    await page.waitForTimeout(500);
  }

  const needed = new Set(REQUIRED_VOICE_CLIPS.map((c) => c.key));
  let cursor: string | null = null;
  do {
    const next: string = cursor === null ? '' : `&cursor=${cursor}`;
    const list: VoiceClipList = await expectCall<VoiceClipList>(
      page,
      200,
      'GET',
      `${PACKS}/${id}/clips?mark=all${next}`,
    );
    const some = list.items.filter((clip) => needed.has(clip.key));
    for (let i = 0; i < some.length; i += 10) {
      await Promise.all(
        some.slice(i, i + 10).map((clip) =>
          expectCall(page, 200, 'PUT', `${PACKS}/${id}/clips/${clip.key}/mark`, {
            verdict: 'right',
            sha256: clip.sha256,
            playedToEnd: true,
            reviewer: 'مستمع تجريبي',
          }),
        ),
      );
    }
    cursor = list.nextCursor;
  } while (cursor !== null);
  await expectCall(page, 200, 'POST', `${PACKS}/${id}/publish`, {
    expectedUpdatedAt: (await head()).updatedAt,
  });
}

/** The doctor called to «العيادة 3», with the voice on for the branch and its window. */
export async function speakInBranch(owner: Page, world: A05World): Promise<void> {
  const { branchId } = world;
  const room = await expectCall<Room>(owner, 201, 'POST', '/scheduling/rooms', {
    branchId,
    name: 'العيادة 3',
    kind: 'room',
  });
  const day = await expectCall<QueueToday>(owner, 200, 'GET', `/queue/today?branchId=${branchId}`);
  const card = day.cards.find((c: QueueCard) => c.doctor.memberId === world.doctor.id);
  if (!card) throw new Error('no card for the doctor today');
  await expectCall(owner, 200, 'PUT', `/queue/${card.queueId}/room`, {
    ...command(),
    roomId: room.id,
  });
  const { settings } = await expectCall<QueueVoice>(
    owner,
    200,
    'GET',
    `/queue/voice?branchId=${branchId}`,
  );
  await expectCall(owner, 200, 'PUT', '/queue/voice', {
    branchId,
    expectedUpdatedAt: settings.updatedAt,
    enabled: true,
    times: 1,
    volume: 80,
    periods: [],
    rooms: [{ roomId: room.id, phraseKey: 'd.clinic.3' }],
    screens: [{ screenId: null, speaks: true, correction: 0 }],
  });
}
