// The words of a voice pack and the clips of a call (spec A-10 criteria 1, 2, 3, 6, 10, 16, 44).
import { describe, expect, it } from 'vitest';
import {
  announcement,
  numberWords,
  REQUIRED_VOICE_CLIPS,
  readWrongClips,
  VOICE_CLIPS,
  VOICE_PHRASES,
  wrongClipsText,
} from '../src/index.ts';

describe('the numbers in words', () => {
  it.each([
    [1, 'واحد'],
    [2, 'اثنان'],
    [3, 'ثلاثة'],
    [4, 'أربعة'],
    [5, 'خمسة'],
    [6, 'ستة'],
    [7, 'سبعة'],
    [8, 'ثمانية'],
    [9, 'تسعة'],
    [10, 'عشرة'],
    [11, 'أحد عشر'],
    [12, 'اثنا عشر'],
    [13, 'ثلاثة عشر'],
    [18, 'ثمانية عشر'],
    [19, 'تسعة عشر'],
    [20, 'عشرون'],
    [21, 'واحد وعشرون'],
    [32, 'اثنان وثلاثون'],
    [48, 'ثمانية وأربعون'],
    [50, 'خمسون'],
    [66, 'ستة وستون'],
    [77, 'سبعة وسبعون'],
    [80, 'ثمانون'],
    [99, 'تسعة وتسعون'],
    [100, 'مئة'],
    [101, 'مئة وواحد'],
    [103, 'مئة وثلاثة'],
    [110, 'مئة وعشرة'],
    [112, 'مئة واثنا عشر'],
    [125, 'مئة وخمسة وعشرون'],
    [200, 'مئتان'],
    [202, 'مئتان واثنان'],
    [300, 'ثلاثمئة'],
    [411, 'أربعمئة وأحد عشر'],
    [500, 'خمسمئة'],
    [600, 'ستمئة'],
    [700, 'سبعمئة'],
    [840, 'ثمانمئة وأربعون'],
    [999, 'تسعمئة وتسعة وتسعون'],
  ])('%i is «%s»', (n, words) => {
    expect(numberWords(n)).toBe(words);
  });

  // The rule again, written the other way round: the words of a number add up to it.
  it('add up to the number, from 1 to 999, each unlike the others', () => {
    const value = new Map<string, number>();
    for (let n = 1; n <= 19; n += 1) value.set(numberWords(n), n);
    for (let n = 20; n <= 90; n += 10) value.set(numberWords(n), n);
    for (let n = 100; n <= 900; n += 100) value.set(numberWords(n), n);
    expect(value.size).toBe(36);
    const heard = new Set<string>();
    for (let n = 1; n <= 999; n += 1) {
      const words = numberWords(n);
      heard.add(words);
      // Every added part is joined by «و»; «واحد» alone begins with one of its own.
      const parts = words.split(/ و(?=\S)/);
      const sum = parts.reduce((total, part) => total + (value.get(part) ?? Number.NaN), 0);
      expect(sum, words).toBe(n);
    }
    expect(heard.size).toBe(999);
  });

  it.each([0, 1000, 1.5, -1, Number.NaN])('has no words for %s', (n) => {
    expect(() => numberWords(n)).toThrow(RangeError);
  });
});

describe('the clips of a pack', () => {
  it('are the chime, «انظر إلى الشاشة», 64 destinations and 999 numbers', () => {
    expect(VOICE_PHRASES).toHaveLength(64);
    expect(VOICE_CLIPS).toHaveLength(2 + 64 + 999);
    expect(new Set(VOICE_CLIPS.map((c) => c.key)).size).toBe(VOICE_CLIPS.length);
    expect(REQUIRED_VOICE_CLIPS).toHaveLength(2 + 64 + 300);
    expect(REQUIRED_VOICE_CLIPS.at(-1)).toMatchObject({ key: 'n.300', text: 'الرقم ثلاثمئة' });
  });

  it('say the destination whole, and show its number in digits', () => {
    expect(VOICE_PHRASES.find((p) => p.key === 'd.clinic.4')).toEqual({
      key: 'd.clinic.4',
      group: 'clinic',
      text: 'العيادة رقم 4',
      spoken: 'إلى العيادة رقم أربعة',
    });
    expect(VOICE_PHRASES.find((p) => p.key === 'd.place.laboratory')?.spoken).toBe('إلى المختبر');
  });

  it('are listed for the generator and read back', () => {
    const wrong = VOICE_CLIPS.filter((c) => ['n.103', 'd.room.2'].includes(c.key));
    const list = wrongClipsText(wrong);
    expect(list).toBe('d.room.2\tإلى الغرفة رقم اثنان\nn.103\tالرقم مئة وثلاثة\n');
    // As a Windows editor may save it.
    expect(readWrongClips(`\uFEFF${list.replaceAll('\n', '\r\n')}`)).toEqual(['d.room.2', 'n.103']);
    expect(() => readWrongClips('n.1000')).toThrow('n.1000');
  });
});

describe('announcement()', () => {
  const all = () => true;
  const without =
    (...keys: string[]) =>
    (key: string) =>
      !keys.includes(key);
  const call = { ticketNumber: 47, phraseKey: 'd.clinic.4', times: 1 } as const;
  const said = (a: ReturnType<typeof announcement>) => [a.result, ...a.clips.map((c) => c.key)];

  it('says the number and the destination, once or twice', () => {
    expect(said(announcement(call, all))).toEqual(['voice', 'chime', 'n.47', 'd.clinic.4']);
    expect(announcement({ ...call, times: 2 }, all).clips).toEqual([
      { key: 'chime', afterMs: 0 },
      { key: 'n.47', afterMs: 0 },
      { key: 'd.clinic.4', afterMs: 0 },
      { key: 'chime', afterMs: 1000 },
      { key: 'n.47', afterMs: 0 },
      { key: 'd.clinic.4', afterMs: 0 },
    ]);
  });

  it('says «انظر إلى الشاشة» for a room without a phrase', () => {
    expect(said(announcement({ ...call, phraseKey: null }, all))).toEqual([
      ...['voice', 'chime', 'n.47', 'look'],
    ]);
  });

  it.each([
    ['the destination', ['d.clinic.4'], ['partial', 'chime', 'n.47', 'look']],
    ['the chime', ['chime'], ['partial', 'n.47', 'd.clinic.4']],
    ['the number', ['n.47'], ['chime', 'chime']],
    ['both destinations', ['d.clinic.4', 'look'], ['chime', 'chime']],
    ['the number and the chime', ['n.47', 'chime'], ['silent']],
  ])('without %s', (_name, missing, expected) => {
    expect(said(announcement(call, without(...missing)))).toEqual(expected);
  });

  it('never says a number alone', () => {
    const keys = ['chime', 'n.47', 'd.clinic.4', 'look'];
    for (let mask = 0; mask < 16; mask += 1) {
      const has = (key: string) => (mask & (1 << keys.indexOf(key))) !== 0;
      const { clips } = announcement({ ...call, times: 2 }, has);
      clips.forEach((clip, i) => {
        if (clip.key === 'n.47') expect(clips[i + 1]?.key).toMatch(/^(d\.|look)/);
      });
    }
  });

  it('plays only the chime for a number no pack has', () => {
    const has = (key: string) => VOICE_CLIPS.some((c) => c.key === key);
    expect(said(announcement({ ...call, ticketNumber: 1000 }, has))).toEqual(['chime', 'chime']);
  });
});
