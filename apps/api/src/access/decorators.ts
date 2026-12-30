// Every route handler carries exactly one of these; the start-up check refuses anything else.
import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PermissionKey } from './permissions.ts';
import type { Principal } from './principal.ts';

export const PUBLIC_METADATA = 'shifa:access:public';
export const PERMISSION_METADATA = 'shifa:access:permission';
export const SIGNED_IN_METADATA = 'shifa:access:signed-in';

/** Open to anonymous callers. Use only for probes and genuinely public pages. */
export const Public = (): MethodDecorator => SetMetadata(PUBLIC_METADATA, true);

/** Needs an authenticated principal holding `key` in its active tenant/branch. */
export const RequirePermission = (key: PermissionKey): MethodDecorator =>
  SetMetadata(PERMISSION_METADATA, key);

export const ANY_PERMISSION_METADATA = 'shifa:access:any-permission';

/**
 * Needs an authenticated principal holding one of `keys` in its active tenant/branch (A-12-02: a
 * report's key is in the path, and each report has its own right). The handler then checks the one
 * it needs with PermissionCheck; this annotation alone never says which was held.
 */
export const RequireAnyPermission = (
  ...keys: readonly [PermissionKey, PermissionKey, ...PermissionKey[]]
): MethodDecorator => SetMetadata(ANY_PERMISSION_METADATA, keys);

/**
 * Needs a signed-in person, whatever their roles and clinic: their own session and account
 * routes (A-01-02). Never for tenant data: that needs @RequirePermission.
 */
export const SignedIn = (): MethodDecorator => SetMetadata(SIGNED_IN_METADATA, true);

export const PLATFORM_ADMIN_METADATA = 'shifa:access:platform-admin';
export const BEFORE_MFA_METADATA = 'shifa:access:before-mfa';

/**
 * Needs a super admin (A-01-03): the admin web's clinic and owner-support routes. Work goes
 * through withPlatformAdmin() (audited); a super admin never passes a tenant permission check.
 */
export const PlatformAdmin = (): MethodDecorator => SetMetadata(PLATFORM_ADMIN_METADATA, true);

/**
 * With @SignedIn only: reachable before the second factor (session view, sign-out, TOTP
 * enrolment and challenge). Every other route answers 403 `mfa_enrolment_required` or
 * `mfa_challenge_required` until the session has passed MFA where it must (A-01a criterion 11).
 */
export const BeforeMfa = (): MethodDecorator => SetMetadata(BEFORE_MFA_METADATA, true);

export const PATIENT_METADATA = 'shifa:access:patient';

/**
 * Needs a patient's own session (A-11a-04, ADR-0063), never a member's: the account's appointments,
 * persons and consent. The handler reads @CurrentPatient(), and no clinic scope is bound.
 */
export const PatientOnly = (): MethodDecorator => SetMetadata(PATIENT_METADATA, true);

export const OPEN_WHILE_DELETING_METADATA = 'shifa:access:open-while-deleting';

/**
 * With @PatientOnly only (A-11b-04, spec A-11b criteria 6, 52): answered while the account is being
 * deleted: the session itself, signing out and restoring. Every other patient route answers 409
 * `being_deleted` then.
 */
export const OpenWhileDeleting = (): MethodDecorator =>
  SetMetadata(OPEN_WHILE_DELETING_METADATA, true);

export const SUPPORT_WRITE_METADATA = 'shifa:access:support-write';

/**
 * With @SignedIn only (A-02-05, ADR-0050): the one write a support session may make, ending its
 * own grant (`POST /auth/support/end`). Every other non-GET route answers 403 `support_read_only`
 * in a support session; the start-up check refuses this marker on any other route.
 */
export const SupportSessionWrite = (): MethodDecorator => SetMetadata(SUPPORT_WRITE_METADATA, true);

export const READ_IN_BODY_METADATA = 'shifa:access:read-in-body';

/**
 * With @RequirePermission on a POST only (A-03-03): a read whose input travels in the body
 * because it is personal data (a patient search term, spec A-03 criterion 6). A support session
 * may call it like a GET; its transaction stays READ ONLY there, so the handler must answer
 * without writing in that scope (patient search skips its key backfill there) and must reach no
 * other database or service that would write. The support matrix lists every such route.
 */
export const ReadInBody = (): MethodDecorator => SetMetadata(READ_IN_BODY_METADATA, true);

export const NOT_IN_SUPPORT_METADATA = 'shifa:access:not-in-support';

/**
 * A read an owner may make that a support session may not (A-02 Permissions: the subscription
 * card, the support log; A-02-05 review 2): 403 `forbidden` in a support session.
 */
export const NotInSupportSession = (): MethodDecorator =>
  SetMetadata(NOT_IN_SUPPORT_METADATA, true);

export const OPEN_WHEN_SUSPENDED_METADATA = 'shifa:access:open-when-suspended';

/**
 * With @RequirePermission('clinic.export') and @NotInSupportSession only (A-12-04, OD-274): the owner
 * of a suspended clinic may still take its data away. Every other tenant route answers them 403
 * `clinic_suspended`; the start-up check refuses this marker beside any other key, and the route
 * matrix lists the routes that carry it.
 */
export const OpenWhenSuspended = (): MethodDecorator =>
  SetMetadata(OPEN_WHEN_SUSPENDED_METADATA, true);

export const WHILE_WITH_PATIENT_METADATA = 'shifa:access:while-with-patient';

/**
 * Answered while the session's device is with a patient (B-02-09, spec B-02c criterion 7); every other
 * route of a member then answers 423 `with_patient`, in every tab. Only on the handlers the start-up
 * check names: the session itself, signing out and the page the patient reads.
 */
export const WhileWithPatient = (): MethodDecorator =>
  SetMetadata(WHILE_WITH_PATIENT_METADATA, true);

export const ENTITLEMENT_GATE_METADATA = 'shifa:access:entitlement-gate';
export const FLAG_GATE_METADATA = 'shifa:access:flag-gate';

/**
 * With @RequirePermission only (A-02-03): after the permission, the clinic must have the feature
 * entitlement `key` on, else 403 `feature_unavailable`. A key outside the entitlement catalogue
 * stops the start.
 */
export const RequireEntitlement = (key: string): MethodDecorator =>
  SetMetadata(ENTITLEMENT_GATE_METADATA, key);

/**
 * With @RequirePermission only (A-02-03): after the permission, the flag `key` must be on for the
 * clinic, else 403 `feature_unavailable`. A key outside the flag catalogue stops the start.
 */
export const RequireFlag = (key: string): MethodDecorator => SetMetadata(FLAG_GATE_METADATA, key);

/** The principal the guard authenticated for this request (set before the handler runs). */
const principals = new WeakMap<object, Principal>();

export function rememberPrincipal(request: object, principal: Principal): void {
  principals.set(request, principal);
}

/** Factory of @CurrentPrincipal(): the contract check knows it reads no client input. */
export function currentPrincipalFactory(_data: unknown, context: ExecutionContext): Principal {
  const principal = principals.get(context.switchToHttp().getRequest<object>());
  // Only on @SignedIn / @RequirePermission / @PlatformAdmin routes: the guard authenticated.
  if (!principal) throw new Error('@CurrentPrincipal() on a route without authentication');
  return principal;
}

/** Handler parameter: the authenticated principal (never read headers for it yourself). */
export const CurrentPrincipal = createParamDecorator(currentPrincipalFactory);
