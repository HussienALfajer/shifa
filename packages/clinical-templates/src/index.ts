// Public surface of @shifa/clinical-templates: the published templates and the engine over them.
import type { TemplateDefinition } from './definition.ts';
import { createEngine, type TemplateEngine } from './engine.ts';
import { VISIT_NOTE_URL, VISIT_NOTE_V1 } from './visit-note.ts';

export {
  ALLERGENS_2026_1,
  type AllergenItem,
  type AllergenVersion,
  PUBLISHED_ALLERGENS,
} from './allergens.ts';
export {
  parseTemplateRef,
  type TemplateDefinition,
  TemplateError,
  type TemplateRef,
  type TemplateSection,
  templateRef,
} from './definition.ts';
export {
  DIAGNOSES_2026_1,
  type DiagnosisItem,
  type DiagnosisList,
  PUBLISHED_DIAGNOSES,
} from './diagnoses/index.ts';
export {
  type AnswerProblem,
  createEngine,
  type NoteAnswer,
  type NoteResponse,
  type RenderedSection,
  type TemplateEngine,
} from './engine.ts';
export {
  OBSERVATIONS_2026_1,
  type ObservationValue,
  type Observed,
  observationsOf,
} from './observations.ts';
export {
  PHRASES_2026_1,
  type PhraseItem,
  type PhraseVersion,
  PUBLISHED_PHRASES,
} from './phrases.ts';
export { VISIT_NOTE_URL } from './visit-note.ts';
export {
  isClassified,
  PUBLISHED_VITAL_RANGES,
  VITAL_RANGES_2026_1,
  type VitalRangeSet,
} from './vital-ranges.ts';
export {
  BMI_FORMULA_VERSION,
  type BmiCategory,
  bmiCategory,
  bmiOf,
  canonicalVital,
  markOf,
  RANGED_VITALS,
  type RangedVital,
  tenths,
  VITAL_BANDS,
  VITAL_RULES,
  VITALS,
  type Vital,
  type VitalBand,
  type VitalMark,
  type VitalProblem,
  type VitalRange,
  type VitalRule,
  vitalProblem,
} from './vitals.ts';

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
