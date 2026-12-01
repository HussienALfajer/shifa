// The order of an occurrence's waiting patients (spec A-05 criteria 5, 6, 8, 36, 44; slices
// A-05-02 and A-05-03): implemented beside the move table in the appointments module, which the
// appointment's reads share.
export {
  arrivalPlace,
  isLate,
  lateMinutes,
  NIL_ANCHOR,
  type Ordered,
  orderQueue,
  type QueueItem,
  ruleAt,
  ruleFor,
  type Waiting,
  type WalkInRule,
  waitingOrder,
} from '../appointments/index.ts';
