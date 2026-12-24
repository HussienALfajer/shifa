// Public surface of the messaging module: other code imports from here, never from its files.
export { Background } from './background.ts';
export { appointmentTold } from './engine/appointments.ts';
export {
  type DelayOf,
  type DelayStanding,
  delayAudience,
  delayBegan,
  delaysTold,
  endDelays,
  tellCleared,
  tellDelay,
} from './engine/delays.ts';
export { MessageEngine } from './engine/engine.service.ts';
export { type InstallmentTold, installmentsTold } from './engine/installments.ts';
export { eventsOn } from './engine/ledger.ts';
export { pushReceipt } from './engine/outcome.ts';
export {
  type AppDevice,
  INSTALLMENTS_PORT,
  type InstallmentsPort,
  PATIENT_APP_PORT,
  type PatientAppPort,
} from './engine/ports.ts';
export type { PushOptions } from './engine/push.ts';
export { WhatsAppHealth } from './health.service.ts';
export { MessagingModule, type WhatsAppOptions } from './messaging.module.ts';
export { optInInvites } from './opt-ins.ts';
