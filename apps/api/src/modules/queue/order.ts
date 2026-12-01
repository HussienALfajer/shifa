// The base order of an occurrence's waiting patients (spec A-05 criterion 5): implemented beside
// the move table in the appointments module, which the appointment's reads share.
export {
  isLate,
  lateMinutes,
  type Waiting,
  waitingOrder,
} from '../appointments/index.ts';
