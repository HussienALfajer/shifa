// Scope binding (A-01b criterion 8, backlog M1): the guard checks a permission in one tenant,
// branch and person, and hands exactly that scope to the handler (@CurrentScope()). TenantDb
// opens withTenant() only with a scope issued here, so a handler cannot run in a tenant the guard
// did not check: a copied, edited or hand-made object is no scope. The exceptions, each documented:
// linkScope(), a route bound to a verified link (invitation acceptance) takes the link's tenant,
// because the person is not yet a member there; deviceScope() (A-05-06), a waiting-room TV takes
// the clinic of a device token whose signature was checked; ticketScope() (A-05-07),
// gatewayScope() (A-09-02), jobScope() (A-12-04), patientScope() (A-11a-04) and
// handOverScope() (B-02-09) below.
// test/architecture/tenant-access lists the only files that may call them.
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Principal } from './principal.ts';

export interface RequestScope {
  readonly tenantId: string;
  readonly branchId: string | null;
  /** The person acting (audit actor, `app.user_id`). */
  readonly userId: string;
  /**
   * A support session's scope (A-02-05): TenantDb opens every transaction READ ONLY, so a write
   * the guard did not refuse still fails in the database. Absent for every other scope.
   */
  readonly readOnly?: true;
  /**
   * Who acts when it is no member (A-11a-04): the patient of an online booking, or the system that
   * ends a request nobody answered. History rows then name no person. Absent for a member.
   */
  readonly actor?: 'patient' | 'system';
}

const issued = new WeakSet<object>();
const byRequest = new WeakMap<object, RequestScope>();

function issue(scope: RequestScope): RequestScope {
  const frozen = Object.freeze({ ...scope });
  issued.add(frozen);
  return frozen;
}

/** Guard only: the scope it checked for this request. */
export function bindScope(request: object, scope: RequestScope): RequestScope {
  const bound = issue(scope);
  byRequest.set(request, bound);
  return bound;
}

/**
 * The documented exception: a route bound to a verified link (invitation accept and decline)
 * acts in the link's clinic. Call only after the link was found by its token hash.
 */
export function linkScope(scope: { tenantId: string; userId: string }): RequestScope {
  return issue({ tenantId: scope.tenantId, branchId: null, userId: scope.userId });
}

/** The person of a device scope: none (`app.user_id` the nil UUID; audit rows carry no actor). */
export const NO_PERSON = '00000000-0000-0000-0000-000000000000';

/**
 * The second exception (A-05-06): a route bound to a waiting-room screen's device token acts in
 * the token's clinic and branch. Call only with the clinic of a token whose signature the API
 * checked (identity's ScreenDevices.verify()); the screen row is then checked in that clinic.
 */
export function deviceScope(scope: { tenantId: string; branchId: string | null }): RequestScope {
  return issue({ tenantId: scope.tenantId, branchId: scope.branchId, userId: NO_PERSON });
}

/**
 * The third exception (A-05-07): the public QR read acts in the clinic of a ticket token found by
 * its hash (queue_ticket_lookup). No branch and no person: the read writes nothing.
 */
export function ticketScope(scope: { tenantId: string }): RequestScope {
  return issue({ tenantId: scope.tenantId, branchId: null, userId: NO_PERSON });
}

/**
 * The fourth exception (A-11a-02, ADR-0063): the public site acts in the clinic of a public address
 * found in the directory, or a change made elsewhere rebuilds a clinic's published copy; nobody is
 * signed in there. With `userId`, one's own appearance in another clinic one is a doctor of: call
 * only with a clinic found among that person's active memberships on the auth path. A stranger's
 * reads are `readOnly`: the database refuses any write in them.
 */
export function publicScope(scope: {
  tenantId: string;
  userId?: string;
  readOnly?: true;
}): RequestScope {
  const { tenantId, userId = NO_PERSON, readOnly } = scope;
  return issue({ tenantId, branchId: null, userId, ...(readOnly ? { readOnly } : {}) });
}

/**
 * The fifth exception (A-09-02): a WhatsApp event or the health check acts in one clinic without a
 * person. Call only with the clinic named by a session whose container signed the webhook, or by the
 * list of sessions due for a check, or by the lists of clinics with messages or installments due
 * (the message worker, A-09-03), or by a super admin's audited stop (its owners are told); the
 * clinic's session row is then read in that clinic.
 */
export function gatewayScope(scope: { tenantId: string }): RequestScope {
  return issue({ tenantId: scope.tenantId, branchId: null, userId: NO_PERSON });
}

/**
 * The sixth exception (A-12-04): what the API makes in the background for a clinic goes on after a
 * restart, and is deleted when its time is over, with nobody asking. Call only with a clinic of the
 * list of those due (`clinicsWithFilesDue`); the work due is then read in that clinic. A making of a
 * full export names the owner who asked, whose rights it was asked with.
 */
export function jobScope(scope: { tenantId: string; userId?: string }): RequestScope {
  return issue({ tenantId: scope.tenantId, branchId: null, userId: scope.userId ?? NO_PERSON });
}

/**
 * The eighth exception (B-02-09): a member takes back the device they handed to a patient, on a route
 * of their own session, whose clinic the adapter read from it. Call only once their password was
 * checked again; null: no clinic is open in it (it was suspended meanwhile).
 */
export function handOverScope({
  tenantId,
  userId,
  withPatient,
  support,
}: Principal): RequestScope | null {
  if (withPatient === undefined || support !== undefined) throw new Error('no device handed over');
  return tenantId === null ? null : issue({ tenantId, branchId: null, userId });
}

/**
 * The seventh exception (A-11a-04, ADR-0063): what a patient books, moves or cancels online is
 * written in the clinic by the API, and a request nobody answered is ended by the system. Call only
 * with the clinic of a hold or an appointment that was found for that patient's account under the
 * patient's own database role, or with a clinic of the list of requests due.
 */
export function patientScope(scope: {
  tenantId: string;
  actor: 'patient' | 'system';
}): RequestScope {
  return issue({
    tenantId: scope.tenantId,
    branchId: null,
    userId: NO_PERSON,
    actor: scope.actor,
  });
}

/**
 * True only for a scope the guard, linkScope(), deviceScope(), ticketScope(), publicScope(),
 * gatewayScope(), jobScope() or patientScope() issued (and nobody changed: it is frozen).
 */
export function isIssuedScope(candidate: unknown): candidate is RequestScope {
  return typeof candidate === 'object' && candidate !== null && issued.has(candidate);
}

/** Factory of @CurrentScope(): the contract check knows it reads no client input. */
export function currentScopeFactory(_data: unknown, context: ExecutionContext): RequestScope {
  const scope = byRequest.get(context.switchToHttp().getRequest<object>());
  // Only on @RequirePermission routes: the guard checked a tenant.
  if (!scope) throw new Error('@CurrentScope() on a route without a permission check');
  return scope;
}

/** Handler parameter: the tenant, branch and person the guard checked for this request. */
export const CurrentScope = createParamDecorator(currentScopeFactory);
