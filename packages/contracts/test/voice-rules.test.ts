// The rules the settings page, the screens and the API share (spec A-10 criteria 2, 25, 26, 38).
import { describe, expect, it } from 'vitest';
import {
  correctedVolume,
  MuteQueueVoice,
  suggestedPhrase,
  VOICE_PHRASES,
  type VoicePeriodRule,
  voiceAt,
  voicePeriods,
} from '../src/index.ts';

const period = (span: string, volume: number | null = null): VoicePeriodRule => {
  const [from = '', to = ''] = span.split('-');
  return { from, to, volume };
};
const problems = (...spans: string[]) =>
  voicePeriods(spans.map((span) => period(span))).map((i) => `${String(i.index)} ${i.reason}`);

describe('the volume periods', () => {
  it.each([
    ['apart', ['08:00-09:00', '14:00-16:00']],
    ['touching', ['08:00-09:00', '09:00-10:00']],
    ['across midnight', ['22:00-06:00', '06:00-07:00', '21:00-22:00']],
    ['a day less a minute', ['00:00-23:59']],
    ['none', []],
  ])('%s: allowed', (_, spans) => {
    expect(problems(...spans)).toEqual([]);
  });

  it.each([
    ['one inside another', ['08:00-12:00', '09:00-10:00']],
    ['by a minute', ['08:00-09:01', '09:00-10:00']],
    ['the same', ['08:00-09:00', '08:00-09:00']],
    ['after midnight', ['22:00-06:00', '05:59-07:00']],
    ['before midnight', ['22:00-06:00', '21:00-22:01']],
    ['both across midnight', ['22:00-01:00', '23:00-02:00']],
  ])('%s: both are named', (_, spans) => {
    expect(problems(...spans)).toEqual(['0 periods_overlap', '1 periods_overlap']);
  });

  it('refuses one that lasts no time, and any beyond four', () => {
    expect(problems('08:00-08:00', '07:00-09:00')).toEqual(['0 period_empty']);
    expect(
      problems('01:00-02:00', '02:00-03:00', '03:00-04:00', '04:00-05:00', '05:00-06:00'),
    ).toEqual(['4 too_many_periods']);
  });
});

describe('the volume at a minute', () => {
  const settings = {
    volume: 70,
    periods: [period('14:00-16:00'), period('22:00-06:00', 30), period('16:00-17:00')],
  };
  const at = (time: string) =>
    voiceAt(settings, Number(time.slice(0, 2)) * 60 + Number(time.slice(3)));

  it.each([
    ['13:59', 70, 'general', 1],
    ['14:00', null, 'period', 180],
    ['16:30', null, 'period', 30],
    ['17:00', 70, 'general', 300],
    ['23:00', 30, 'period', 420],
    ['00:00', 30, 'period', 360],
    ['05:59', 30, 'period', 1],
    ['06:00', 70, 'general', 480],
  ])('%s', (time, volume, source, minutesLeft) => {
    expect(at(time)).toEqual({ volume, source, minutesLeft });
  });

  it('never changes without periods, or with periods of the same volume', () => {
    expect(voiceAt({ volume: 50, periods: [] }, 0).minutesLeft).toBeNull();
    expect(voiceAt({ volume: 50, periods: [period('01:00-02:00', 50)] }, 0).minutesLeft).toBeNull();
  });

  it('a screen’s correction stays between 10 and 100; silence stays silence', () => {
    expect(correctedVolume(70, 20)).toBe(90);
    expect(correctedVolume(70, 50)).toBe(100);
    expect(correctedVolume(30, -50)).toBe(10);
    expect(correctedVolume(null, 50)).toBeNull();
  });
});

describe('the phrase a room’s name says', () => {
  it.each([
    ['العيادة رقم 3', 'd.clinic.3'],
    ['العيادة 3', 'd.clinic.3'],
    ['العيادة رقم ٣', 'd.clinic.3'],
    ['العيادة ۱۲', 'd.clinic.12'],
    [' الغرفه   20 ', 'd.room.20'],
    ['الكرسي 10', 'd.chair.10'],
    ['الإدارة', suggestedPhrase('الاداره')],
    ['عيادة 3', 'd.clinic.3'],
    ['غرفة رقم 1', 'd.room.1'],
    ['كرسي ٢', 'd.chair.2'],
    ['مختبر', 'd.place.laboratory'],
  ])('«%s»', (name, key) => {
    expect(suggestedPhrase(name)).toBe(key);
    expect(key).not.toBeNull();
  });

  it.each(['العيادة 21', 'العيادة', 'عيادة الدكتور', 'العيادة 3 أ', 'رقم', ''])(
    'nothing for «%s»',
    (name) => {
      expect(suggestedPhrase(name)).toBeNull();
    },
  );

  it('gives every ready phrase its own key', () => {
    for (const { text, key } of VOICE_PHRASES) expect(suggestedPhrase(text), text).toBe(key);
  });
});

it('a mute names exactly one length', () => {
  const branchId = '0193a4c2-7d1e-7a00-8000-000000000001';
  const ok = (body: object) => MuteQueueVoice.safeParse({ branchId, ...body }).success;
  expect([{ minutes: 15 }, { minutes: 60 }, { restOfDay: true }, { off: true }].every(ok)).toBe(
    true,
  );
  expect([{}, { minutes: 20 }, { minutes: 15, off: true }, { off: false }].some(ok)).toBe(false);
});
