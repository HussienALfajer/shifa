// The components of the clinic's home page (slice A-13-03), part of the public API: index.ts exports all
// of this file, so apps import from '@shifa/ui' as for every other component.
export {
  type BranchLine,
  BranchLines,
  type BranchLinesProps,
} from './branch-lines/branch-lines.tsx';
export {
  HiddenFigure,
  type HiddenFigureProps,
  type HiddenFigureState,
  type HiddenFigureWords,
} from './hidden-figure/hidden-figure.tsx';
export {
  type SetupStep,
  SetupSteps,
  type SetupStepsProps,
} from './setup-steps/setup-steps.tsx';
export {
  WaitingList,
  type WaitingListItem,
  type WaitingListPlace,
  type WaitingListProps,
  WaitingNote,
  type WaitingNoteProps,
} from './waiting-list/waiting-list.tsx';
