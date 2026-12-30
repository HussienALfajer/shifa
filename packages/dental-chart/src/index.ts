// Public surface of the dental chart's rules: other code imports from here, never from its files.
export type { Command, CommandOf, Context, Part, Said } from './command.ts';
export {
  CHANGES,
  type CopiedTooth,
  type CopyChange,
  changesSince,
  type MouthCopy,
  mouthCopy,
  type SentRecord,
  sentRecords,
} from './copy.ts';
export { mouthOn } from './day.ts';
export { allowedOn, type Decision, DONE_FROM, decide, type RecordAction } from './decide.ts';
export { type End, endsOf, mustAsk, type Unit } from './ends.ts';
export {
  COMMAND_KINDS,
  type CommandKind,
  type DentitionValues,
  type DiagnosisValues,
  END_KINDS,
  EVENT_KINDS,
  type EventEnd,
  type EventKind,
  type Held,
  inForce,
  isValue,
  type NoteValues,
  type Place,
  ROLES,
  type Role,
  SUBJECTS,
  type Subject,
  type ToothEvent,
  type ToothValues,
  versionKey,
} from './events.ts';
export {
  type HistoryEntry,
  type HistoryTone,
  type HistoryUntil,
  historyOf,
  recordedDays,
  whyBare,
  wrongSince,
} from './history.ts';
export {
  CHILD_FAVOURITES,
  DETAILS,
  type Detail,
  DIAGNOSIS_KINDS,
  type DiagnosisKind,
  EXTRACTION_REASONS,
  type ExtractionReason,
  FAVOURITES,
  FAVOURITES_MAX,
  ITEM_RULES,
  ITEMS,
  type Item,
  isFavourite,
  isFound,
  STATUSES,
  type Status,
} from './items.ts';
export {
  isFront,
  isMolar,
  type Marks,
  type MouthMarks,
  marksOf,
  NO_MARKS,
  openGap,
  type Recorded,
  recordsOn,
  sideOf,
} from './marks.ts';
export {
  isGone,
  type Merge,
  type Mouth,
  mouthOf,
  on,
  standing,
  type ToothHeld,
  unitsWith,
} from './mouth.ts';
export {
  type NotedRecord,
  type NoteLine,
  noteLines,
  type SayName,
  staleInNote,
  stillNoted,
} from './note.ts';
export { type Question, questionsOf } from './questions.ts';
export { IMPOSSIBLE, type Impossible, type Refusal } from './reasons.ts';
export { bridgeUnits, conflicts, type Problem, whyNot } from './refuse.ts';
export { SHOWN, type Shown, shownOf, treatedMarks } from './shown.ts';
export { mouthOfVisits } from './signed.ts';
export {
  AREAS,
  type Area,
  archOf,
  DENTITIONS,
  type Dentition,
  dentitionOf,
  isMilk,
  isTooth,
  isUpper,
  MILK_TEETH,
  PERMANENT_TEETH,
  SURFACES,
  type Surface,
  sharesPlace,
  spanOf,
  stands,
  startingTeeth,
  type Teeth,
  teethIn,
} from './teeth.ts';
export {
  FOUND_KINDS,
  HAS_KINDS,
  LISTENERS,
  type Listener,
  type PatientTooth,
  type PatientWide,
  PLAN_KINDS,
  patientTooth,
  patientWide,
  placeName,
  placesIn,
  plainPlace,
  TOLD_MOST,
  type Told,
  type ToothPlace,
  tellAll,
  tellTooth,
} from './tell.ts';
