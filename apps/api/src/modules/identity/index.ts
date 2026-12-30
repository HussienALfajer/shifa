// Public surface of the identity module: other code imports from here, never from its files.
export { BetterAuthAdapter } from './better-auth.adapter.ts';
export { ChartHashKey, chartHashKey } from './chart-hash-key.ts';
export { CheckInCodes } from './check-in-codes.ts';
export { ClinicalHashKey } from './clinical-hash-key.ts';
export { type DoctorClinic, DoctorClinics } from './doctor-clinics.ts';
export { IdentityModule, type IdentityModuleOptions } from './identity.module.ts';
export { IdentityAudit } from './identity-audit.ts';
export { type IdentityClaimRow, IdentityClaims } from './identity-claims.ts';
export { IdentityProof } from './identity-proof.ts';
export { DEFAULT_CLINIC_WEB_URL } from './links.ts';
export { MemberAccounts, type NewMemberLink } from './member-accounts.service.ts';
export { type ActionBy, type NewSetupLink, OwnerAccounts } from './owner-accounts.service.ts';
export {
  checkPasswordRules,
  isCommonPassword,
  type PasswordProblem,
} from './password-rules.ts';
export { PatientLock } from './patient-lock.ts';
export { type FoundClaim, PhoneClaims } from './phone-claims.ts';
export {
  PhoneProofs,
  type ProofMessage,
  type ProofRequest,
  type ProofRow,
  usableUntil,
} from './phone-proofs.ts';
export {
  PlatformNumber,
  type PlatformSessionChange,
  type PlatformSessionRow,
} from './platform-number.ts';
export { foldText } from './proof-code.ts';
export {
  CLEAR_PROOF_COOKIE,
  PROOF_COOKIE,
  proofRequest,
  proofSecretOf,
  setProofCookie,
} from './proof-keys.ts';
export { networkOf, ScreenDevices } from './screen-devices.ts';
export { CLEAR_SUPPORT_COOKIE, SESSION_COOKIE, SUPPORT_COOKIE } from './session-cookie.ts';
export {
  parseSeedArgs,
  type SeedArgs,
  SeedError,
  type SeededSuperAdmin,
  type SeedSuperAdminInput,
  seedSuperAdmin,
} from './super-admin-seed.ts';
export { SupportDirectory } from './support-directory.ts';
export { TicketLinks } from './ticket-links.ts';
export { AUTH_DB, type IdentitySecrets } from './tokens.ts';
