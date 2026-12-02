// Expected times (spec A-05 criteria 11, 12; slice A-05-04): implemented beside the order in the
// appointments module, which the appointment's reads (list view, detail) share.
export {
  type DoneVisit,
  type ExpectedInput,
  expectedTimes,
  paceMinutes,
  visitMinutes,
} from '../appointments/index.ts';
