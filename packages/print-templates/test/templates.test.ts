// Spec A-08 criteria 23–25, 27, 30 and "Money, abuse and privacy" (slice A-08-04): what a typed text
// may do to the page (nothing), what a page never prints, the words it chooses, and the pins shared
// with infra/pdf and the font's package.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  blankSheetHtml,
  documentHtml,
  FONT_FILES,
  fontCss,
  measuringSheetHtml,
  samplePage,
} from '../src/index.ts';
import { fontAssets } from '../src/node.ts';
import { PAGES_SCRIPT, PAGES_SCRIPT_HASH } from '../src/pages-script.ts';
import { ageText, momentText } from '../src/text.ts';
import { GOTENBERG_COMMAND, GOTENBERG_IMAGE } from '../test-harness/index.ts';
import { drug, IMAGES, LAYOUT, line, page } from './fixtures.ts';

const options = { fontCss: fontCss((n) => n) };
const html = (...args: Parameters<typeof page>) => documentHtml(page(...args), IMAGES, options);
/** The page's body without the script, which is the same on every page. */
const bodyOf = (text: string) => text.slice(text.indexOf('<body>'), text.indexOf('<script>'));
const styleOf = (text: string) => text.slice(text.indexOf('<style>'), text.indexOf('</style>'));

const NASTY = `"><script>alert(1)</script></style><img src=x onerror=alert(1)>'&}body{display:none}`;

describe('a typed text stays text', () => {
  it('in every field a person fills', () => {
    const { clinic, doctor, patient } = page();
    const text = html({
      clinic: {
        ...clinic,
        name: NASTY,
        secondLine: NASTY,
        footer: NASTY,
        address: NASTY,
        phones: [NASTY],
      },
      doctor: {
        ...doctor,
        name: NASTY,
        specialty: NASTY,
        licence: { kind: 'syndicate', number: NASTY },
      },
      patient: { ...patient, name: NASTY },
      diagnosis: NASTY,
      content: {
        lines: [
          line(drug(NASTY, NASTY, 'tablet'), NASTY, { note: NASTY }),
          line(drug(null, NASTY, 'tablet', NASTY), NASTY),
          {
            ...line(drug('x', null, 'tablet'), NASTY),
            drug: null,
            freeText: { name: NASTY, instruction: NASTY },
          },
        ],
        advice: NASTY,
      },
    });
    expect(bodyOf(text)).not.toMatch(/<script|onerror=alert\(1\)>|<img src=x/);
    expect(text.match(/<script>/g)).toHaveLength(1);
    // The style is the same whatever was typed.
    expect(styleOf(text)).toBe(styleOf(html()));
    expect(bodyOf(text).match(/&lt;script&gt;/g)?.length).toBeGreaterThan(10);
  });

  it('a layout’s numbers are numbers of a page', () => {
    const odd = { topMm: 1e9, bottomMm: -5 };
    const text = bodyOf(html({}, { ...odd, header: 'preprinted' }));
    expect(text.match(/style="height:[^"]*"/g)).toEqual([
      'style="height:100mm"',
      'style="height:6mm"',
    ]);
  });

  it('a picture is one the server made, or none', () => {
    const images = {
      logo: 'https://example.com/logo.png',
      signature: 'data:image/svg+xml;base64,AAAA',
      stamp: `data:image/png;base64,AAAA" onload="x`,
    };
    const text = bodyOf(documentHtml(page({ signing: 'image' }), images, options));
    expect(text).not.toContain('<img');
  });

  it('the page may run its own script alone and call nobody', () => {
    const hash = createHash('sha256').update(PAGES_SCRIPT).digest('base64');
    expect(PAGES_SCRIPT_HASH).toBe(hash);
    const policy = /Content-Security-Policy" content="([^"]*)"/.exec(html())?.[1] ?? '';
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain(`script-src 'sha256-${hash}';`);
    expect(policy).not.toMatch(/https?:|script-src[^;]*unsafe/);
  });
});

describe('what is printed', () => {
  it('a doctor’s title once, also when the team wrote it in the name', () => {
    const { doctor } = page();
    const named = (title: 'dr' | 'prof_dr', name: string) =>
      bodyOf(html({ doctor: { ...doctor, title, name } }));
    expect(named('dr', 'د. سامر')).toContain('>د. سامر<');
    expect(named('dr', 'سامر')).toContain('>د. سامر<');
    expect(named('prof_dr', 'د. سامر')).toContain('>أ.د. سامر<');
  });

  it('a hand space, or the pictures chosen, never both', () => {
    const hand = bodyOf(html());
    expect(hand).toContain('area hand');
    expect(hand).not.toContain(IMAGES.signature);
    const image = bodyOf(html({ signing: 'image', stamped: true }));
    expect(image).not.toContain('area hand');
    expect(image).toContain(IMAGES.signature);
    expect(image).toContain(IMAGES.stamp);
  });

  it('the marks: a copy with its time, a cancelled one across the page, an original with none', () => {
    const at = '2026-12-16T09:05:00.000Z';
    const copy = bodyOf(html({ mark: { kind: 'copy', printedAt: at, cancelledAt: null } }));
    expect(copy).toMatch(
      /نسخة · طُبعت <bdi class="ltr" dir="ltr">16\/12\/2026<\/bdi> الساعة <bdi class="ltr" dir="ltr">12:05</,
    );
    expect(copy).not.toContain('class="across"');
    const cancelled = bodyOf(
      html({ mark: { kind: 'cancelled', printedAt: null, cancelledAt: at } }),
    );
    expect(cancelled).toContain('ملغاة · لا تُصرف');
    expect(cancelled).toContain('class="across"');
    expect(bodyOf(html())).not.toMatch(/نسخة|ملغاة/);
  });

  it('the file number, the diagnosis and the replaced number only where they are asked for', () => {
    expect(bodyOf(html({}, { fileNumber: false }))).not.toContain('10233');
    expect(bodyOf(html())).not.toMatch(/التشخيص|بديل عن رقم/);
    expect(bodyOf(html({ diagnosis: 'صداع', replacesNumber: '2026-000001' }))).toMatch(
      /بديل عن رقم.*2026-000001.*التشخيص.*صداع/s,
    );
  });

  it('the blank sheet: no patient, no number, no picture but the logo', () => {
    const { clinic, doctor } = page();
    const text = bodyOf(
      blankSheetHtml({ clinic, doctor, layout: LAYOUT, logo: IMAGES.logo }, options),
    );
    expect(text).toContain('area hand');
    expect(text.match(/<img/g)).toHaveLength(1);
    expect(text).not.toMatch(/2026-|عدد الأدوية/);
    expect(text.match(/<div class="rule">/g)).toHaveLength(9);
    const three = blankSheetHtml({ clinic, doctor, layout: LAYOUT, logo: null }, options, 3);
    expect(three.match(/<section class="doc">/g)).toHaveLength(3);
  });

  it('the measuring sheet covers what the settings take; the sample is nobody’s', () => {
    const sheet = bodyOf(measuringSheetHtml('a4', options));
    expect(sheet).toContain('top:60mm');
    expect(sheet).toContain('bottom:40mm');
    const sample = samplePage(page().clinic, LAYOUT, '2026-12-24');
    expect([sample.signing, sample.number]).toEqual(['hand', null]);
  });

  it('refuses a kind it has no template for', () => {
    expect(() => html({ kind: 'sick_leave' })).toThrow('no print template');
  });
});

describe('words', () => {
  it('an age, day first dates and the clinic’s time', () => {
    const age = (years: number, months: number | null, estimated = false) =>
      ageText({ years, months, estimated });
    expect([age(34, null), age(3, null), age(2, null), age(1, null), age(0, 8), age(0, 0)]).toEqual(
      ['34 سنة', '3 سنوات', 'سنتان', 'سنة واحدة', '8 أشهر', 'أقل من شهر'],
    );
    expect(age(103, null, true)).toBe('103 سنوات تقريبًا');
    // Past midnight there, still the day before in UTC.
    expect(momentText('2026-12-16T21:30:00.000Z', 'Asia/Damascus')).toMatch(/17\/12\/2026.*00:30/);
  });
});

describe('pins', () => {
  it('the font’s files and ranges are the package’s', () => {
    const require = createRequire(import.meta.url);
    for (const { name, weight, range } of FONT_FILES) {
      const css = readFileSync(
        require.resolve(`@fontsource/vazirmatn/${String(weight)}.css`),
        'utf8',
      );
      const face = css.split('@font-face').find((f) => f.includes(name));
      expect(face).toContain(range);
    }
    expect(fontAssets().map((a) => a.name)).toEqual(FONT_FILES.map((f) => f.name));
  });

  it('the tested PDF service is the one of infra/pdf', () => {
    const compose = readFileSync(
      join(import.meta.dirname, '..', '..', '..', 'infra', 'pdf', 'compose.yml'),
      'utf8',
    );
    expect(compose).toContain(`image: ${GOTENBERG_IMAGE}`);
    const flags = [...compose.matchAll(/^ {6}- (.+)$/gm)]
      .map((m) => m[1])
      .slice(0, GOTENBERG_COMMAND.length);
    expect(flags).toEqual(GOTENBERG_COMMAND);
    expect(compose).toContain('- 127.0.0.1:');
  });
});
