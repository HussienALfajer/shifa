// Spec A-07 criteria 5, 62 (slice A-07-02; CLN-28, CLN-29): published template versions are
// immutable (a change of a published version's content fails against its frozen hash), a `linkId`
// never takes a new meaning, and a response saved under version 1 renders identically after
// version 2 is published.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  answerProblem,
  createEngine,
  LINK_IDS,
  PUBLISHED_TEMPLATES,
  parseTemplateRef,
  renderNote,
  type TemplateDefinition,
  TemplateError,
  templateRef,
  VISIT_NOTE_URL,
  visitNoteTemplate,
} from '../src/index.ts';
import { frozenProblems, hashOf } from './freeze.ts';

const frozen = JSON.parse(
  readFileSync(new URL('../frozen.json', import.meta.url), 'utf8'),
) as Record<string, string>;

const v1 = visitNoteTemplate();
/** A second version as a later slice could publish it: plan first, a new section, a new limit. */
const v2: TemplateDefinition = {
  url: v1.url,
  version: 2,
  sections: [
    { linkId: 'plan', maxLength: 2000 },
    ...v1.sections.filter((s) => s.linkId !== 'plan' && s.linkId !== 'assessment'),
    { linkId: 'home_care', maxLength: 500 },
  ],
};
const v2Meanings = { ...LINK_IDS, home_care: 'what the patient does at home' };

describe('the published core template (criterion 5)', () => {
  it('shifa:core/visit-note v1 has the six sections in order', () => {
    expect(templateRef(v1)).toBe('shifa:core/visit-note|1');
    expect(VISIT_NOTE_URL).toBe('shifa:core/visit-note');
    expect(v1.sections.map((s) => s.linkId)).toEqual([
      'chief_complaint',
      'present_illness',
      'examination',
      'assessment',
      'plan',
      'follow_up_advice',
    ]);
    expect(v1.sections.every((s) => s.maxLength === 4000)).toBe(true);
  });

  it('every published version matches its frozen hash, and nothing frozen is missing', () => {
    expect(frozenProblems(PUBLISHED_TEMPLATES, frozen)).toEqual([]);
  });

  it('red: a changed, removed or unfrozen version is reported', () => {
    const changed = { ...v1, sections: v1.sections.map((s) => ({ ...s, maxLength: 10 })) };
    const ref = templateRef(v1);
    expect(frozenProblems([changed], frozen)).toEqual([`${ref}: content changed after publishing`]);
    expect(frozenProblems([], frozen)).toEqual([`${ref}: a published version was removed`]);
    expect(frozenProblems([v1, v2], frozen)).toEqual([
      'shifa:core/visit-note|2: not frozen (add its hash to frozen.json)',
    ]);
  });

  it('the hash follows the content and not the key order of the definition', () => {
    const reordered = {
      sections: v1.sections.map((s) => ({ maxLength: s.maxLength, linkId: s.linkId })),
      version: v1.version,
      url: v1.url,
    };
    expect(hashOf(reordered)).toBe(hashOf(v1));
    expect(hashOf({ ...v1, sections: [...v1.sections].reverse() })).not.toBe(hashOf(v1));
  });
});

describe('linkIds (criterion 5)', () => {
  it('every linkId has one registered meaning, and the meanings are frozen', () => {
    for (const { linkId } of PUBLISHED_TEMPLATES.flatMap((t) => t.sections)) {
      expect(LINK_IDS, linkId).toHaveProperty(linkId);
    }
    for (const [linkId, meaning] of Object.entries(LINK_IDS)) {
      expect(frozen[`linkId:${linkId}`], linkId).toBe(meaning);
    }
  });

  it('red: a linkId with a new meaning is reported', () => {
    const reused = { ...LINK_IDS, plan: 'the installment plan' };
    expect(frozenProblems(PUBLISHED_TEMPLATES, frozen, reused)).toEqual([
      'linkId plan: reused with a new meaning',
    ]);
  });

  it('refuses an unregistered linkId, one twice in a version, and a version published twice', () => {
    expect(() => createEngine([v2], LINK_IDS)).toThrow(TemplateError);
    const twice = { ...v1, sections: [...v1.sections, { linkId: 'plan' as const, maxLength: 1 }] };
    expect(() => createEngine([twice], LINK_IDS)).toThrow(TemplateError);
    expect(() => createEngine([v1, v1], LINK_IDS)).toThrow(TemplateError);
  });
});

describe('rendering a stored response (criteria 5, 62)', () => {
  const response = {
    template: { url: VISIT_NOTE_URL, version: 1 },
    answers: [
      { linkId: 'plan', text: 'راحة وسوائل' },
      { linkId: 'chief_complaint', text: 'ألم في الحلق منذ يومين' },
    ],
  };

  it('renders every section of the version in its order, an unanswered one empty', () => {
    const rendered = renderNote(response);
    expect(rendered.map((s) => s.linkId)).toEqual(v1.sections.map((s) => s.linkId));
    expect(rendered[0]).toEqual({
      linkId: 'chief_complaint',
      labelKey: 'clinical.note.chief_complaint',
      maxLength: 4000,
      text: 'ألم في الحلق منذ يومين',
    });
    expect(rendered[1]?.text).toBe('');
  });

  it('renders a version 1 response identically after version 2 is published', () => {
    const before = JSON.stringify(createEngine([v1], LINK_IDS).render(response));
    const later = createEngine([v1, v2], v2Meanings);
    expect(JSON.stringify(later.render(response))).toBe(before);
    expect(later.latest(VISIT_NOTE_URL).version).toBe(2);
    expect(later.render({ ...response, template: { url: v1.url, version: 2 } })[0]?.linkId).toBe(
      'plan',
    );
  });

  it('refuses a version that was never published and an answer its version does not know', () => {
    expect(() => renderNote({ ...response, template: { url: v1.url, version: 9 } })).toThrow(
      TemplateError,
    );
    expect(() =>
      renderNote({ ...response, answers: [{ linkId: 'home_care', text: 'x' }] }),
    ).toThrow(TemplateError);
  });

  it('reads and writes `url|version`', () => {
    expect(parseTemplateRef('shifa:core/visit-note|1')).toEqual(response.template);
    expect(parseTemplateRef('shifa:core/visit-note')).toBeNull();
    expect(parseTemplateRef('shifa:core/visit-note|0')).toBeNull();
    expect(parseTemplateRef('shifa:core/visit-note|1.5')).toBeNull();
  });
});

describe('checking an answer against its version (criterion 62)', () => {
  const ref = { url: VISIT_NOTE_URL, version: 1 };

  it('names what is wrong, or null', () => {
    expect(answerProblem(ref, 'plan', 'راحة')).toBeNull();
    expect(answerProblem(ref, 'plan', '')).toBeNull();
    expect(answerProblem(ref, 'plan', 'ا'.repeat(4000))).toBeNull();
    expect(answerProblem(ref, 'plan', 'ا'.repeat(4001))).toBe('section_too_long');
    expect(answerProblem(ref, 'home_care', 'x')).toBe('unknown_link_id');
    // A name every object has is not a section.
    expect(answerProblem(ref, 'constructor', 'x')).toBe('unknown_link_id');
  });

  it('counts characters, not UTF-16 units', () => {
    expect(answerProblem(ref, 'plan', '😀'.repeat(4000))).toBeNull();
    expect(answerProblem(ref, 'plan', '😀'.repeat(4001))).toBe('section_too_long');
  });
});
