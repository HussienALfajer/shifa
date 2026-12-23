// The template engine (ADR-0009; spec A-07 criteria 5, 62): finds a published version, checks an
// answer against it and renders a stored response by the version it was saved under, so a note
// reads the same after newer versions are published. The API and the clinic web run this same
// code; the API's check is the one that counts.
import {
  type TemplateDefinition,
  TemplateError,
  type TemplateRef,
  type TemplateSection,
  templateRef,
} from './definition.ts';

export interface NoteAnswer {
  readonly linkId: string;
  readonly text: string;
}

export interface NoteResponse {
  readonly template: TemplateRef;
  readonly answers: readonly NoteAnswer[];
}

export interface RenderedSection extends TemplateSection {
  /** The i18n key of the section's title. */
  readonly labelKey: string;
  /** Empty when the section has no answer. */
  readonly text: string;
}

/** Why an answer is refused (the keys of the API's `validation_failed` reasons). */
export type AnswerProblem = 'unknown_link_id' | 'section_too_long';

export interface TemplateEngine {
  /** The published version `ref`; throws TemplateError when it was never published. */
  resolve(ref: TemplateRef): TemplateDefinition;
  /** The newest version of `url`: what a new response is saved under. */
  latest(url: string): TemplateDefinition;
  answerProblem(ref: TemplateRef, linkId: string, text: string): AnswerProblem | null;
  /** Every section of the response's own version, in order, with its answer or empty. */
  render(response: NoteResponse): RenderedSection[];
}

/** Longer than `max` characters (code points, as PostgreSQL's char_length counts). */
function isLongerThan(text: string, max: number): boolean {
  if (text.length <= max) return false;
  return Array.from(text).length > max;
}

/**
 * The engine over `templates`. Refuses to start on a version published twice, a linkId twice in a
 * version, or a linkId without a registered meaning.
 */
export function createEngine(
  templates: readonly TemplateDefinition[],
  meanings: Readonly<Record<string, string>>,
): TemplateEngine {
  const byRef = new Map<string, TemplateDefinition>();
  for (const template of templates) {
    const ref = templateRef(template);
    if (byRef.has(ref)) throw new TemplateError(`${ref} is published twice`);
    const ids = new Set<string>();
    for (const { linkId } of template.sections) {
      if (ids.has(linkId)) throw new TemplateError(`${ref} lists ${linkId} twice`);
      if (!Object.hasOwn(meanings, linkId)) {
        throw new TemplateError(`${ref}: ${linkId} has no registered meaning`);
      }
      ids.add(linkId);
    }
    byRef.set(ref, template);
  }

  const resolve = (ref: TemplateRef): TemplateDefinition => {
    const found = byRef.get(templateRef(ref));
    if (!found) throw new TemplateError(`${templateRef(ref)} is not a published template`);
    return found;
  };

  return {
    resolve,
    latest(url) {
      const versions = [...byRef.values()].filter((t) => t.url === url);
      const [newest] = versions.sort((a, b) => b.version - a.version);
      if (!newest) throw new TemplateError(`${url} has no published version`);
      return newest;
    },
    answerProblem(ref, linkId, text) {
      const section = resolve(ref).sections.find((s) => s.linkId === linkId);
      if (!section) return 'unknown_link_id';
      return isLongerThan(text, section.maxLength) ? 'section_too_long' : null;
    },
    render({ template, answers }) {
      const definition = resolve(template);
      const texts = new Map(answers.map((a) => [a.linkId, a.text]));
      for (const linkId of texts.keys()) {
        if (!definition.sections.some((s) => s.linkId === linkId)) {
          throw new TemplateError(`${templateRef(template)} has no section ${linkId}`);
        }
      }
      return definition.sections.map((s) => ({
        linkId: s.linkId,
        labelKey: `clinical.note.${s.linkId}`,
        maxLength: s.maxLength,
        text: texts.get(s.linkId) ?? '',
      }));
    },
  };
}
