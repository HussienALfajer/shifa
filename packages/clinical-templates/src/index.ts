// Public surface of @shifa/clinical-templates: the published templates and the engine over them.
export {
  ALLERGENS_2026_1,
  type AllergenItem,
  type AllergenVersion,
  PUBLISHED_ALLERGENS,
} from './allergens.ts';
export {
  CONSENT_TEXT_KINDS,
  CONSENT_TEXTS_2026_1,
  type ConsentTextItem,
  type ConsentTextKind,
  type ConsentTextList,
  PUBLISHED_CONSENT_TEXTS,
} from './consent-texts.ts';
export {
  parseTemplateRef,
  type TemplateDefinition,
  TemplateError,
  type TemplateRef,
  type TemplateSection,
  templateRef,
} from './definition.ts';
export {
  DENTAL_DIAGNOSES_2026_1,
  DENTAL_DIAGNOSIS_KINDS,
  type DentalDiagnosisItem,
  type DentalDiagnosisKind,
  type DentalDiagnosisList,
  PUBLISHED_DENTAL_DIAGNOSES,
} from './dental-diagnoses.ts';
export {
  DIAGNOSES_2026_1,
  type DiagnosisItem,
  type DiagnosisList,
  PUBLISHED_DIAGNOSES,
} from './diagnoses/index.ts';
export {
  DRUG_FORM_ROUTES,
  DRUG_GROUPS_2026_1,
  DRUGS_2026_1,
  type DrugForm,
  type DrugGroup,
  type DrugItem,
  type DrugList,
  type DrugRoute,
  PUBLISHED_DRUGS,
} from './drugs/index.ts';
export {
  type AnswerProblem,
  createEngine,
  type NoteAnswer,
  type NoteResponse,
  type RenderedSection,
  type TemplateEngine,
} from './engine.ts';
export {
  answerProblem,
  LINK_IDS,
  PUBLISHED_TEMPLATES,
  renderNote,
  VISIT_NOTE_URL,
  visitNoteTemplate,
} from './note.ts';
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
export {
  addDays,
  daysInWords,
  type Leave,
  leaveOf,
  missingFields,
  PUBLISHED_REPORTS,
  REPORT_LINK_IDS,
  type ReportDefinition,
  type ReportFieldType,
  type ReportProblem,
  type ReportSection,
  reportDefinition,
  reportProblem,
  reportTemplate,
  writtenFields,
} from './report.ts';
export {
  PUBLISHED_REPORT_WORDING,
  REPORT_WORDING_2026_1,
  type ReportKind,
  type ReportWordingItem,
  type ReportWordingList,
} from './report-wording.ts';
export {
  type DoseUnit,
  PUBLISHED_RX_TEMPLATES,
  RX_TEMPLATES_2026_1,
  type RxTemplate,
  type RxTemplateLine,
  type RxTemplateList,
  type TemplateDose,
} from './rx-templates.ts';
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
