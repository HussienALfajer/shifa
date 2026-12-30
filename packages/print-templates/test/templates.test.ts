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
  sampleReportPage,
  withSpacesNamed,
} from '../src/index.ts';
import { fontAssets } from '../src/node.ts';
import { PAGES_SCRIPT, PAGES_SCRIPT_HASH } from '../src/pages-script.ts';
import { pieces } from '../src/report.ts';
import { ageText, momentText } from '../src/text.ts';
import { GOTENBERG_COMMAND, GOTENBERG_IMAGE } from '../test-harness/index.ts';
import { drug, IMAGES, LAYOUT, LEAVE, line, PATIENT, page, report } from './fixtures.ts';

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
    const copy = bodyOf(
      html({ mark: { kind: 'copy', printedAt: at, cancelledAt: null, withdrawnOn: null } }),
    );
    expect(copy).toMatch(
      /نسخة · طُبعت <bdi class="ltr" dir="ltr">16\/12\/2026<\/bdi> الساعة <bdi class="ltr" dir="ltr">12:05</,
    );
    expect(copy).not.toContain('class="across"');
    const cancelled = bodyOf(
      html({ mark: { kind: 'cancelled', printedAt: null, cancelledAt: at, withdrawnOn: null } }),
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
    const said = bodyOf(
      documentHtml(sampleReportPage(page().clinic, LAYOUT, '2026-12-24'), IMAGES, options),
    );
    for (const words of ['إجازة مرضية', '3 أيام', '24/12/2026', '26/12/2026', '27/12/2026'])
      expect(said).toContain(words);
  });

  it('names the spaces of paper printed beforehand on a screen only', () => {
    const plain = documentHtml(
      samplePage(page().clinic, { ...LAYOUT, header: 'preprinted' }, '2026-12-24'),
      IMAGES,
      options,
    );
    const named = withSpacesNamed(plain, { top: 'ترويسة "</style>', bottom: 'أسفل' });
    expect(plain).not.toContain('outline');
    expect(named).toContain('content:"ترويسة /style>"');
    expect(named).toContain('.empty.bottom::before{content:"أسفل"}');
    expect(bodyOf(named)).toBe(bodyOf(plain));
  });

  it('refuses a report without its words', () => {
    expect(() => html({ kind: 'sick_leave' })).toThrow('without its content');
  });
});

describe('a report (slice A-08-05)', () => {
  const said = (...args: Parameters<typeof report>) =>
    bodyOf(documentHtml(report(...args), IMAGES, options)).replace(/<[^>]+>/g, '');
  const leave = { leave: LEAVE };
  const male = { patient: { ...page().patient, sex: 'male' as const } };

  it('a leave says its last day, how long it is and the first day after it', () => {
    const text = said('sick_leave', { employer: 'مدرسة تجريبية' }, leave);
    expect(text).toContain('إلى: مدرسة تجريبية');
    expect(text).toContain(
      `راجعتني المريضة ${PATIENT} بتاريخ 16/12/2026، وأوصي لها بإجازة مرضية مدتها 5 أيام، من 30/12/2026 إلى 03/01/2027 ضمنًا.`,
    );
    expect(text).toMatch(/أول يوم بعد الإجازة.*04\/01\/2027/);
    expect(text).toContain('رقم الإجازة:2026-000431');
    expect(text).not.toMatch(/التشخيص|السبب|عدد الأدوية/);
  });

  it('the words of a man, of another doctor’s visit and of none', () => {
    expect(said('sick_leave', {}, leave, male)).toMatch(/راجعني المريض .*وأوصي له بإجازة/);
    expect(said('sick_leave', {}, { ...leave, ownVisit: false })).toMatch(
      /راجعت المريضة .* العيادة بتاريخ/,
    );
    expect(said('sick_leave', {}, { ...leave, visitDay: null })).toContain('أوصي للمريضة');
    expect(said('medical_report', {}, {}, male)).toContain('وهذا بيان حالته.');
    expect(said('medical_report', {}, { visitDay: null })).toContain('هذا بيان حالة المريضة');
    expect(said('referral', {}, {}, male)).toMatch(/أحيل إليكم المريض .*، وأشكر تعاونكم/);
  });

  it('only what was written, each under its title, the closing words last without one', () => {
    const text = said('medical_report', {
      addressee: 'من يهمّه الأمر',
      history: 'سعال\n\nثم حرارة',
      closing: 'بناءً على طلبها',
    });
    expect(text).toMatch(/إلى: من يهمّه الأمر.*القصة المرضية\s*سعال.*ثم حرارة.*بناءً على طلبها/s);
    expect(text).not.toMatch(/الفحص|التوصية|التشخيص/);
  });

  it('the clinic’s own fields that were frozen, and the number it replaces', () => {
    const extra = {
      customFields: [{ label: 'جهة العمل', value: 'معمل تجريبي' }],
      replacesNumber: '2026-000430',
    };
    const text = said('referral', { addressee: 'د. مثال' }, {}, extra);
    expect(text).toContain('جهة العمل:معمل تجريبي');
    expect(text).toContain('بديل عن رقم:2026-000430');
  });

  it('a cancelled one says it is not to be acted on', () => {
    const at = '2026-12-16T09:05:00.000Z';
    const mark = {
      kind: 'cancelled',
      printedAt: null,
      cancelledAt: at,
      withdrawnOn: null,
    } as const;
    expect(said('sick_leave', {}, leave, { mark })).toContain('ملغاة · لا يُعمل بها · 16/12/2026');
    expect(said('medical_report', {}, {}, { mark })).toContain('ملغى · لا يُعمل به');
    expect(said('referral', {}, {}, { mark })).toContain('ملغاة · لا يُعمل بها');
  });

  it('a typed word stays a word', () => {
    const extra = { customFields: [{ label: NASTY, value: NASTY }] };
    const text = bodyOf(
      documentHtml(
        report('referral', { addressee: NASTY, reason: NASTY, closing: NASTY }, {}, extra),
        IMAGES,
        options,
      ),
    );
    expect(text).not.toMatch(/<script|onerror=alert\(1\)>|<img src=x/);
    expect(text.match(/&lt;script&gt;/g)).toHaveLength(5);
  });

  it('a long paragraph goes in pieces of whole sentences, and nothing of it is lost', () => {
    const long = 'جملة قصيرة هنا. '.repeat(150).trim();
    const cut = pieces(long);
    expect(cut.length).toBeGreaterThan(2);
    expect(cut.join(' ')).toBe(long);
    for (const piece of cut) expect(piece).toMatch(/\.$/);
    expect(pieces('كلمة '.repeat(300).trim()).join(' ')).toBe('كلمة '.repeat(300).trim());
    expect(pieces('ا'.repeat(2000)).join('')).toHaveLength(2000);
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
