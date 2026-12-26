// The password of a full export's archive (spec A-12 criterion 38): long enough, of keyboard signs,
// and not one that a guesser tries first.
import { describe, expect, it } from 'vitest';
import { ArchivePassword } from '../src/index.ts';

const reasons = (password: string) =>
  (ArchivePassword.safeParse(password).error?.issues ?? []).map(
    (i) => (i as { params?: { reason?: string } }).params?.reason,
  );

describe('the archive’s password', () => {
  it.each([
    ['one sign', '111111111111'],
    ['numbers in order', '123456789012'],
    ['a phone number', '+963 940 000 111'],
    ['a word over and over', 'lovelovelove'],
    ['a keyboard run', 'qwertyuiop12'],
    ['two runs in turn', '1q2w3e4r5t6y'],
    ['a best-known word', 'Password12345'],
    ['a city and a year', 'aleppo202611'],
    ['a city, a sign and a year', 'aleppo-202611'],
    ['a name and a year', 'mohammad1990'],
    ['a name and a birthday', 'mohammad15081990'],
    ['a name and a run of digits', 'mohammad12345678'],
  ])('refuses %s', (_, password) => {
    expect(reasons(password)).toEqual(['archive_password_easy']);
  });

  it.each([
    ['olive press, spring 26'],
    ['jasmine-2026-aleppo'],
    ['qamar-7294-zaytun-barada-nahr-shams-laymun-3018'],
    ['kH7#pQ2!vX9z'],
    // Long numbers of no order are no year.
    ['Tr7!92846105'],
    ['Tz4k81927364550'],
  ])('takes %s', (password) => {
    expect(reasons(password)).toEqual([]);
  });

  it('tells a short one, or one of other letters, that alone', () => {
    expect(reasons('1111')).toEqual(['archive_password_short']);
    expect(reasons('كلمة سر طويلة جداً')).toEqual(['archive_password_letters']);
  });
});
