// The WhatsApp and call links (slice A-04-07 part 1; spec A-04 criterion 35; improvements 14, 15,
// 18, 20; OD-158): the message words from i18n, the phone's international digits, the app link
// on a touch device and the web link elsewhere, opened with `noopener,noreferrer`, and nothing
// written to the console (the web apps' only log) on the way.
import { createI18n } from '@shifa/i18n/runtime';
import { createRandom, generatePersonName } from '@shifa/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  hasWhatsAppApp,
  type MessageText,
  openOutside,
  telUrl,
  waDigits,
  whatsappMessage,
  whatsappUrl,
} from '../src/appointments/links.ts';

const i18n = createI18n();
const text: MessageText = (key, values) => i18n.t(key, { ns: 'appointments', ...values });
const random = createRandom(2026_12_02);
const nameOf = (sex: 'male' | 'female') => {
  const n = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  return `${n.given} ${n.family}`;
};

const FACTS = {
  name: nameOf('female'),
  clinic: 'عيادة تجريبية',
  weekday: 'الخميس',
  date: '03/12/2026',
  time: '10:15',
  doctor: `د. ${nameOf('male')}`,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the message', () => {
  it('names the patient, the clinic, the day, the time and the doctor, and the branch phone when it has one', () => {
    const plain = whatsappMessage(text, { ...FACTS, clinicPhone: null });
    expect(plain).toBe(
      `مرحبًا ${FACTS.name}، معكم ${FACTS.clinic}. نذكّركم بموعدكم يوم الخميس 03/12/2026 في 10:15 مع ${FACTS.doctor}.`,
    );
    const withPhone = whatsappMessage(text, { ...FACTS, clinicPhone: '021 222 3344' });
    expect(withPhone).toContain('للتواصل مع العيادة: 021 222 3344');
  });
});

describe('the links', () => {
  it('gives WhatsApp the international digits and the message, typed in, not sent', () => {
    expect(waDigits('+963930012345')).toBe('963930012345');
    const web = whatsappUrl('+963930012345', `مرحبًا ${FACTS.name}`, false);
    expect(web).toBe(
      `https://wa.me/963930012345?text=${encodeURIComponent(`مرحبًا ${FACTS.name}`)}`,
    );
    const app = whatsappUrl('+905320012345', 'a b', true);
    expect(app).toBe('whatsapp://send?phone=905320012345&text=a%20b');
  });

  it('calls the number as it is stored', () => {
    expect(telUrl('+963930012345')).toBe('tel:+963930012345');
  });

  it('takes a touch device to have the app', () => {
    const media = vi.fn((query: string) => ({ matches: query === '(pointer: coarse)' }));
    vi.stubGlobal('matchMedia', media);
    expect(hasWhatsAppApp()).toBe(true);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(hasWhatsAppApp()).toBe(false);
    vi.unstubAllGlobals();
  });

  it('opens apart from the app, with no opener or referrer, and logs nothing', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m),
    );
    const url = whatsappUrl(
      '+963930012345',
      whatsappMessage(text, { ...FACTS, clinicPhone: null }),
      false,
    );
    openOutside(url);
    expect(open).toHaveBeenCalledWith(url, '_blank', 'noopener,noreferrer');
    for (const log of logs) expect(log).not.toHaveBeenCalled();
  });
});
