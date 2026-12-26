// How the guard learns which patient is calling (ADR-0063, A-11a-04). A patient's session is apart from
// every staff session: its own cookie, its own table and its own routes (@PatientOnly). It never makes
// a Principal, so no permission check, no clinic scope and no staff route can be passed with one, and
// a staff session opens no patient route. The port is provided by the patient-account module and
// looked up from the whole application when first needed; without a provider nobody is a patient.
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { ModuleRef } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';

/** The account behind a patient's session: ids only, never the phone. */
export interface PatientPrincipal {
  readonly accountId: string;
  readonly sessionId: string;
  readonly expiresAt: Date;
  /** Of the session, never of what the request says: a cookie is `web`, the app's token `app`. */
  readonly client: 'web' | 'app';
  /**
   * The clinic whose reception confirmed the phone: the number finds charts there alone (ADR-0069).
   * Null when the phone proved itself.
   */
  readonly provenIn: string | null;
  /** Set while the account is being deleted: only @OpenWhileDeleting routes answer it. */
  readonly deletesOn: Date | null;
}

export interface PatientPort {
  /**
   * The caller's account, or null when the request carries no patient session. An app whose session
   * ran out or was ended is told which (401 `session_expired`, `session_ended`), so that it erases
   * its store; an account past its last day answers 410 `account_erased`.
   */
  authenticate(request: FastifyRequest): Promise<PatientPrincipal | null>;
  /** 426 `app_too_old` for an app older than the oldest answered; asked on every `/patient/` route. */
  admit(request: FastifyRequest): void;
}

/** Injection token of the PatientPort. */
export const PATIENT_PORT = Symbol('PATIENT_PORT');

const NO_PATIENTS: PatientPort = {
  authenticate: () => Promise.resolve(null),
  admit: () => undefined,
};

/** The application's PatientPort, or one that knows nobody when no module provides one. */
export function findPatients(moduleRef: ModuleRef): PatientPort {
  try {
    return moduleRef.get<PatientPort>(PATIENT_PORT, { strict: false });
  } catch {
    return NO_PATIENTS;
  }
}

const patients = new WeakMap<object, PatientPrincipal>();

/** Guard only: the patient it authenticated for this request. */
export function rememberPatient(request: object, patient: PatientPrincipal): void {
  patients.set(request, Object.freeze({ ...patient }));
}

/** Factory of @CurrentPatient(): the contract check knows it reads no client input. */
export function currentPatientFactory(_data: unknown, context: ExecutionContext): PatientPrincipal {
  const patient = patients.get(context.switchToHttp().getRequest<object>());
  if (!patient) throw new Error('@CurrentPatient() on a route without @PatientOnly()');
  return patient;
}

/** Handler parameter: the account the guard authenticated on a @PatientOnly route. */
export const CurrentPatient = createParamDecorator(currentPatientFactory);
