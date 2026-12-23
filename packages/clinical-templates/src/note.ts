// The published note templates and the engine over them, on their own subpath
// (`@shifa/clinical-templates/note`): the visit screen draws a note from its own version (OD-238)
// without loading the diagnosis, allergen and phrase lists, which only the server reads.
import type { TemplateDefinition } from './definition.ts';
import { createEngine, type TemplateEngine } from './engine.ts';
import { VISIT_NOTE_URL, VISIT_NOTE_V1 } from './visit-note.ts';

export { VISIT_NOTE_URL } from './visit-note.ts';

/** Every linkId ever published with its one meaning. Add; never change or reuse one (CLN-29). */
export const LINK_IDS: Readonly<Record<string, string>> = {
  chief_complaint: 'why the patient came, in their words',
  present_illness: 'the history of the present illness',
  examination: 'what the doctor found on examination',
  assessment: 'the doctor’s judgement of the findings',
  plan: 'the treatment plan',
  follow_up_advice: 'advice to the patient until the next visit',
};

/** Every published version, oldest first. Add; never edit one (test/engine.test.ts). */
export const PUBLISHED_TEMPLATES: readonly TemplateDefinition[] = [VISIT_NOTE_V1];

const engine = createEngine(PUBLISHED_TEMPLATES, LINK_IDS);

/** The visit note a new visit is written with. */
export const visitNoteTemplate = (): TemplateDefinition => engine.latest(VISIT_NOTE_URL);
export const answerProblem: TemplateEngine['answerProblem'] = (ref, linkId, text) =>
  engine.answerProblem(ref, linkId, text);
export const renderNote: TemplateEngine['render'] = (response) => engine.render(response);
