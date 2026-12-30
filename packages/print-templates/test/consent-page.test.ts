// Spec B-02c criteria 5, 8, 9, 10 (slice B-02-09): what the paper of a consent says, without a browser.
import { describe, expect, it } from 'vitest';
import { documentHtml } from '../src/index.ts';
import { blank, consentPage, drawn } from './consent-fixtures.ts';
import { IMAGES, page } from './fixtures.ts';

const bodyOf = (of: ReturnType<typeof consentPage>, images: typeof IMAGES | null = null) => {
  const html = documentHtml(of, images, { fontCss: '' });
  return html.slice(html.indexOf('<body>'), html.indexOf('<script>'));
};
const textOf = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/ ([.:،)])/g, '$1');
const NASTY = `"><script>alert(1)</script>'&`;
const mark = { printedAt: null, cancelledAt: null, withdrawnOn: null };

describe('the paper of a consent', () => {
  it('names the treatment, its tooth in words, the text by its headings and who signed', () => {
    const body = bodyOf(consentPage(drawn()), IMAGES);
    const text = textOf(body);
    for (const said of [
      'موافقة على قلع سن',
      'رقم الموافقة 2027-000057',
      'قلع بسيط. السن 18: الرحى الثالثة العلوية اليمنى',
      'ما الذي سنفعله',
      'ما قد يحدث بعده',
      'إن لم تفعل شيئًا',
      `كلمة من د. ${consentPage(drawn()).doctor.name} تتناول مميّعًا للدم`,
      'وأوافق على قلع السن المذكور',
      'وُقّعت على الشاشة 02/01/2027 الساعة 10:12 بحضور د. سمر العلي',
      'نص الموافقة: نسخة 3.',
    ]) {
      expect(text).toContain(said);
    }
    expect(text).not.toContain('من نصوص شفا');
    // The patient's hand, and nobody's stamp.
    expect(body.match(/<img src=/g)).toHaveLength(1);
    expect(text).not.toContain('توقيع الطبيب');
  });

  it('printed to be signed by hand it has its lines empty and no number', () => {
    const text = textOf(bodyOf(consentPage(blank())));
    expect(text).toContain('رقم الموافقة —');
    expect(text).toContain('الاسم والصلة: التوقيع: التاريخ: نص الموافقة: نسخة 3.');
    expect(text).not.toContain('وُقّعت');
  });

  it('says whom the signer is to the patient, and why the patient did not sign', () => {
    const signedBy = { name: 'سلمى', relation: 'mother', whyNotPatient: null } as const;
    expect(textOf(bodyOf(consentPage(drawn({ signedBy }))))).toContain('سلمى (الأم)');
    const other = { name: 'عمر', relation: 'child', whyNotPatient: 'cannot_see' } as const;
    const text = textOf(bodyOf(consentPage(drawn({ signedBy: other }))));
    expect(text).toContain('عمر (الابن أو الابنة)');
    expect(text).toContain('وقّع شخص آخر: لا يرى المريض.');
  });

  it('one signed on paper says where its paper is; its day is the paper’s', () => {
    const paper = drawn({ how: 'paper', signedBy: null, signedAt: null, signedOn: '2026-12-30' });
    const text = textOf(bodyOf(consentPage(paper)));
    expect(text).toContain('وُقّعت على الورق بتاريخ 30/12/2026، وصورة الورقة محفوظة');
    expect(text).toContain('التاريخ: 30/12/2026');
  });

  it('a signed refusal never prints the words of a yes', () => {
    const text = textOf(bodyOf(consentPage(drawn({ how: 'refused', reason: 'أخاف من القلع.' }))));
    expect(text).toContain('رفض المريض هذا العلاج في 02/01/2027');
    expect(text).toContain('ولا أوافق على هذا العلاج');
    expect(text).toContain('ما قاله المريض أخاف من القلع.');
    expect(text).not.toContain('وأوافق على قلع السن المذكور');
  });

  it('a signed refusal of the clinic’s own form speaks of no text', () => {
    const own = textOf(bodyOf(consentPage(drawn({ how: 'refused', text: null }))));
    expect(own).toContain('ولا أوافق عليه');
    expect(own).not.toContain('هذا النص');
  });

  it('one taken back or cancelled says so at its head', () => {
    const withdrawn = { ...mark, kind: 'withdrawn', withdrawnOn: '2027-01-10' } as const;
    expect(textOf(bodyOf(consentPage(drawn(), { mark: withdrawn })))).toContain(
      'سُحبت الموافقة في 10/01/2027',
    );
    const cancelled = { ...mark, kind: 'cancelled', cancelledAt: '2027-01-10T08:00:00.000Z' };
    const text = textOf(
      bodyOf(consentPage(drawn(), { mark: { ...cancelled, kind: 'cancelled' } })),
    );
    expect(text).toContain('ملغاة · لا تغطي أي علاج');
  });

  it('on the clinic’s own form: its title is the kind’s, and no text is said to be there', () => {
    const own = textOf(bodyOf(consentPage(drawn({ text: null, how: 'paper' }))));
    expect(own).toContain('موافقة على علاج');
    expect(own).not.toContain('نص الموافقة');
    expect(own).not.toContain('ما الذي سنفعله');
  });

  it('typed text stays text, and it never prints without its content', () => {
    const text = drawn().text;
    if (!text) throw new Error('no text');
    const parts = { ...text.parts, what: NASTY, risks: NASTY };
    const body = bodyOf(
      consentPage(
        drawn({
          text: { ...text, title: NASTY, version: NASTY, statement: NASTY, parts },
          items: [{ name: NASTY, teeth: [], area: 'upper' }],
          line: NASTY,
          signedBy: { name: NASTY, relation: 'relative', whyNotPatient: null },
          presentName: NASTY,
        }),
      ),
    );
    expect(body).not.toContain('<script');
    expect(textOf(body)).toContain('الفك العلوي');
    expect(() => bodyOf(page({ kind: 'dental_consent' }))).toThrow('without its text');
  });
});
