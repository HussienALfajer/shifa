// Public surface of the access model; product modules import only from here.
export { AccessModule } from './access.module.ts';
export {
  AUTH_PORT,
  type Authenticating,
  type AuthPort,
  SessionExpiredError,
  SupportEndedError,
} from './auth.port.ts';
export {
  BeforeMfa,
  CurrentPrincipal,
  NotInSupportSession,
  OpenWhenSuspended,
  OpenWhileDeleting,
  PatientOnly,
  PlatformAdmin,
  Public,
  ReadInBody,
  RequireAnyPermission,
  RequireEntitlement,
  RequireFlag,
  RequirePermission,
  SignedIn,
  SupportSessionWrite,
  WhileWithPatient,
} from './decorators.ts';
export { GATE_PORT, type GatePort } from './gates.ts';
export {
  CurrentPatient,
  isInReach,
  PATIENT_PORT,
  type PatientPort,
  type PatientPrincipal,
  type PatientReach,
  wholeAccount,
} from './patient.port.ts';
export { PermissionCheck } from './permission-check.ts';
export type { PermissionKey } from './permissions.ts';
export {
  PERMISSION_CATALOGUE,
  PermissionCatalogue,
  type PermissionDefinition,
} from './permissions.ts';
export {
  type AccessScope,
  isGranted,
  type MfaState,
  mfaBlock,
  mustEnrolMfa,
  type PermissionOverride,
  type Principal,
  PrincipalError,
  parsePrincipal,
  type RoleAssignment,
  type SupportGrantRef,
} from './principal.ts';
export type { Role } from './roles.ts';
export { PRODUCTION_GRANTS } from './roles.ts';
export {
  CurrentScope,
  deviceScope,
  gatewayScope,
  handOverScope,
  jobScope,
  linkScope,
  NO_PERSON,
  patientScope,
  publicScope,
  type RequestScope,
  ticketScope,
} from './scope.ts';
export { SUPPORT_AUDIT, type SupportAuditPort, type SupportRequest } from './support.ts';
export {
  READ_AUDIT_EVENTS,
  type ReadAudit,
  type ReadAuditEvent,
  TenantDb,
  withScope,
} from './tenant-db.ts';
