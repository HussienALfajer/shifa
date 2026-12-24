// RTL gate (slice A-10-04): SoundState and SoundResult in Arabic RTL and English LTR. The words say
// the state without the colour; amber only where somebody must act; axe is clean in both themes.
import { describe, expect, it } from 'vitest';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import {
  SoundResult,
  type SoundResultKind,
  SoundState,
  type SoundStateKind,
} from './sound-state.tsx';

const STATES: readonly (readonly [SoundStateKind, string, string, string])[] = [
  ['on', 'الصوت يعمل', 'Sound on', 'success'],
  ['blocked', 'الصوت غير مفعّل', 'Sound not enabled', 'warning'],
  ['downloading', 'ينزّل الأصوات 60%', 'Downloading sounds 60%', 'info'],
  ['quiet', 'صامتة حتى 11:00', 'Silent until 11:00', 'neutral'],
  ['muted', 'مكتومة حتى 11:00', 'Muted until 11:00', 'neutral'],
  ['show_only', 'للعرض فقط', 'Shows only', 'neutral'],
  ['off', 'الصوت متوقف', 'Sound off', 'neutral'],
  ['unknown', 'الصوت غير معروف', 'Sound unknown', 'neutral'],
];

const RESULTS: readonly (readonly [SoundResultKind, string, string])[] = [
  ['voice', 'سُمع', 'success'],
  ['partial', 'سُمع الرقم دون الوجهة', 'success'],
  ['chime', 'سُمع الجرس فقط', 'warning'],
  ['silent', 'ظهر دون صوت', 'warning'],
  ['quiet', 'ظهر دون صوت: وقت هادئ', 'neutral'],
  ['muted', 'ظهر دون صوت: مكتومة', 'neutral'],
  ['missed', 'وصل متأخرًا فلم يُنطق', 'warning'],
  ['undone', 'أُلغي قبل أن يُنطق', 'neutral'],
  ['shown', 'ظهر على الشاشة', 'neutral'],
  ['none', 'لا تأكيد', 'warning'],
];

describe.each(['rtl', 'ltr'] as const)('SoundState gate in %s', (dir) => {
  it.each(STATES)('%s is said in words', async (state, arabic, english, tone) => {
    const screen = await renderDir(<SoundState state={state} percent={60} until="11:00" />, {
      dir,
    });
    const chip = screen.container.querySelector('[data-slot="sound-state"]');
    if (!(chip instanceof HTMLElement)) throw new Error('no chip');
    expect(chip.textContent).toBe(dir === 'rtl' ? arabic : english);
    expect(getComputedStyle(chip).color).toBe(tokenColor(`--shifa-color-status-${tone}-fg`, chip));
    expect(chip.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('says other words for a moment', async () => {
    const screen = await renderDir(<SoundState state="on" label="تختبر الآن…" />, { dir });
    expect(screen.container.textContent).toBe('تختبر الآن…');
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        {STATES.map(([state]) => (
          <SoundState key={state} state={state} />
        ))}
        {RESULTS.map(([result]) => (
          <SoundResult key={result} result={result} />
        ))}
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});

describe('SoundResult', () => {
  it.each(RESULTS)('%s', async (result, words, tone) => {
    const screen = await renderDir(<SoundResult result={result} />);
    const chip = screen.container.querySelector('[data-slot="sound-result"]');
    if (!(chip instanceof HTMLElement)) throw new Error('no chip');
    expect(chip.textContent).toBe(words);
    expect(getComputedStyle(chip).color).toBe(tokenColor(`--shifa-color-status-${tone}-fg`, chip));
  });

  it('without a time it names why', async () => {
    const screen = await renderDir(
      <>
        <SoundState state="quiet" />
        <SoundState state="downloading" />
      </>,
    );
    expect(screen.container.textContent).toBe('صامتة: وقت هادئينزّل الأصوات');
  });
});
