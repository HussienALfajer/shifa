// Slice A-09-05's contract check: every answer the page tests use parses with the contract's own
// schema, and every event, state and refusal of a wording has its words on the screen.
import {
  ClinicMessaging,
  MESSAGE_RULES,
  MessageEvent,
  MessageWordings,
  MessagingEvents,
  OptInPoster,
  PhoneProof,
  PlatformMessaging,
  WhatsAppQr,
  WhatsAppRisk,
  WhatsAppState,
  WhatsAppStateName,
  WhatsAppTest,
} from '@shifa/contracts';
import { createI18n } from '@shifa/i18n/runtime';
import { describe, expect, it } from 'vitest';
import { STATE_LOOK } from '../src/admin/messaging-parts.tsx';
import { EVENT_TEXT } from '../src/messaging/events-page.tsx';
import type { MessagingText } from '../src/messaging/text.ts';
import { faultText } from '../src/messaging/wordings-dialog.tsx';
import {
  clinicMessaging,
  events,
  ORIGINAL,
  POSTER,
  platform,
  proof,
  qr,
  RISK,
  trial,
  whatsapp,
  wordings,
} from './a09-support.ts';

const i18n = createI18n();
const text: MessagingText = (key, values) => i18n.t(key, { ns: 'messaging', ...values });

describe('the messages’ fixtures are what the contract sends', () => {
  it.each(WhatsAppStateName.options)('the state %s', (state) => {
    expect(() => WhatsAppState.parse(whatsapp(state))).not.toThrow();
    expect(text(STATE_LOOK[state].word)).not.toBe('');
  });

  it('the rest', () => {
    expect(() => WhatsAppRisk.parse(RISK)).not.toThrow();
    expect(() => WhatsAppQr.parse(qr())).not.toThrow();
    expect(() => WhatsAppTest.parse(trial())).not.toThrow();
    expect(() => OptInPoster.parse(POSTER)).not.toThrow();
    expect(() => MessagingEvents.parse(events())).not.toThrow();
    expect(() => MessageWordings.parse(wordings())).not.toThrow();
    expect(() => PhoneProof.parse(proof())).not.toThrow();
    expect(() => ClinicMessaging.parse(clinicMessaging())).not.toThrow();
    expect(() => PlatformMessaging.parse(platform())).not.toThrow();
  });

  it('every event has its name and its moment', () => {
    expect(Object.keys(EVENT_TEXT).sort()).toEqual([...MessageEvent.options].sort());
  });
});

describe('why a wording is not saved (criterion 5)', () => {
  const good = ORIGINAL[0] ?? '';
  const fault = (wording: string) => faultText(text, 'reminder', wording, MESSAGE_RULES.textMax);

  it('says each fault of the server’s own check', () => {
    expect(fault(good)).toBeNull();
    expect(fault('  ')).toBe('اكتب نص الصيغة.');
    expect(fault(good.replace('{الوقت}', '').replace('{الطبيب}', ''))).toBe(
      'ينقص النص: الوقت، الطبيب',
    );
    expect(fault(`${good} https://example.com`)).toContain('احذف الرابط');
    expect(fault(`${good} {المبلغ}`)).toContain('كلمة لا تعرفها شفاء');
    expect(fault(good.padEnd(500, 'ا'))).toBeNull();
    expect(fault(good.padEnd(501, 'ا'))).toBe('النص أطول من 500 حرف.');
  });
});
