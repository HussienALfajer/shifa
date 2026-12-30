// The identity bounded context (A-01-02, A-01-03): Better Auth as a library on the shifa_auth
// pool, sign-in, sessions, the sign-in throttle, setup links, TOTP, identity audit rows, the
// production AuthPort, and the owner-account actions the platform module calls.
import { type DynamicModule, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import type { AuthDb } from '@shifa/db';
import { CLOCK, type Clock, systemClock } from '../../platform/clock.ts';
import { AccountService } from './account.service.ts';
import { BetterAuthAdapter } from './better-auth.adapter.ts';
import { createShifaAuth } from './better-auth.ts';
import { ChartHashKey } from './chart-hash-key.ts';
import { CheckInCodes } from './check-in-codes.ts';
import { ClinicalHashKey } from './clinical-hash-key.ts';
import { DeviceKeys } from './device-key.ts';
import { DoctorClinics } from './doctor-clinics.ts';
import { IdentityController } from './identity.controller.ts';
import { IdentityAudit } from './identity-audit.ts';
import { IdentityClaims } from './identity-claims.ts';
import { IdentityProof } from './identity-proof.ts';
import { InvitationsController } from './invitations.controller.ts';
import { InvitationsService } from './invitations.service.ts';
import { DEFAULT_CLINIC_WEB_URL } from './links.ts';
import { MeController } from './me.controller.ts';
import { MemberAccounts } from './member-accounts.service.ts';
import { MfaService } from './mfa.service.ts';
import { MfaAttempts } from './mfa-attempts.ts';
import { MyInvitations } from './my-invitations.service.ts';
import { MyPhoneController } from './my-phone.controller.ts';
import { OnboardingController } from './onboarding.controller.ts';
import { OwnerAccounts } from './owner-accounts.service.ts';
import { PasswordCheck } from './password-check.ts';
import { PasswordResetController } from './password-reset.controller.ts';
import { PasswordResets } from './password-reset.service.ts';
import { PatientLock } from './patient-lock.ts';
import { PhoneClaims } from './phone-claims.ts';
import { PhoneProofs } from './phone-proofs.ts';
import { PlatformNumber } from './platform-number.ts';
import { ScreenDevices } from './screen-devices.ts';
import { SessionIssuer } from './session-issuer.ts';
import { SessionsService } from './sessions.service.ts';
import { SetupLinksService } from './setup-links.service.ts';
import { SignInService } from './sign-in.service.ts';
import { SupportDirectory } from './support-directory.ts';
import { SupportHandoffs } from './support-handoff.ts';
import { SupportSessionController } from './support-session.controller.ts';
import { SupportSessions } from './support-sessions.ts';
import { SwitcherService } from './switcher.service.ts';
import { ThrottleService } from './throttle.service.ts';
import { TicketLinks } from './ticket-links.ts';
import {
  AUTH_DB,
  BETTER_AUTH,
  CLINIC_WEB_URL,
  IDENTITY_CONFIG,
  type IdentitySecrets,
} from './tokens.ts';

export interface IdentityModuleOptions {
  /** Created once in main.ts (or by a test); closed by this module at shutdown. */
  authDb: AuthDb;
  secrets: IdentitySecrets;
  clock?: Clock;
  /** Origin of the clinic web app, for setup links. */
  clinicWebUrl?: string;
}

@Module({})
export class IdentityModule implements OnApplicationShutdown {
  constructor(@Inject(AUTH_DB) private readonly authDb: AuthDb) {}

  static register({
    authDb,
    secrets,
    clock = systemClock,
    clinicWebUrl = DEFAULT_CLINIC_WEB_URL,
  }: IdentityModuleOptions): DynamicModule {
    return {
      module: IdentityModule,
      controllers: [
        IdentityController,
        OnboardingController,
        InvitationsController,
        MeController,
        SupportSessionController,
        PasswordResetController,
        MyPhoneController,
      ],
      providers: [
        { provide: AUTH_DB, useValue: authDb },
        { provide: IDENTITY_CONFIG, useValue: secrets },
        { provide: CLOCK, useValue: clock },
        { provide: CLINIC_WEB_URL, useValue: clinicWebUrl },
        IdentityAudit,
        ThrottleService,
        SupportSessions,
        SessionsService,
        SupportHandoffs,
        SupportDirectory,
        // A-11a-02: the clinics a person is a doctor of
        DoctorClinics,
        SessionIssuer,
        {
          provide: BETTER_AUTH,
          inject: [SessionsService],
          useFactory: (sessions: SessionsService) =>
            createShifaAuth({
              authDb,
              secret: secrets.betterAuthSecret,
              clock,
              activeAtSignIn: (userId) => sessions.activeAtSignIn(userId),
            }),
        },
        SignInService,
        SetupLinksService,
        PasswordCheck,
        MfaAttempts,
        MfaService,
        // A-12-04: the password and a code asked for again before a clinic's data leaves
        IdentityProof,
        // B-02-09: a device handed to a patient, and taken back
        PatientLock,
        OwnerAccounts,
        MemberAccounts,
        InvitationsService,
        MyInvitations,
        SwitcherService,
        AccountService,
        // A-07-16: the key of what a member's browser keeps for later
        DeviceKeys,
        BetterAuthAdapter,
        // A-05-06: waiting-room TVs' pairing codes and device tokens (the auth path, its keys)
        ScreenDevices,
        // A-05-07: tickets' link key and origin
        TicketLinks,
        // A-05-08: the chart replay hash's key
        ChartHashKey,
        // A-07-02: the clinical commands' replay hash
        ClinicalHashKey,
        // A-11b-04: the code of the day on a branch's waiting-room screen
        CheckInCodes,
        // A-09-02: phones proven by WhatsApp or at reception, and what they open
        PlatformNumber,
        PhoneProofs,
        PhoneClaims,
        // A-11b-04: whose a patient's account is, by an identity paper
        IdentityClaims,
        PasswordResets,
      ],
      exports: [
        // A-11a-04: the patient's account opens with a proof, on the auth path
        AUTH_DB,
        IdentityAudit,
        IdentityProof,
        PatientLock,
        PlatformNumber,
        PhoneProofs,
        PhoneClaims,
        IdentityClaims,
        BetterAuthAdapter,
        OwnerAccounts,
        MemberAccounts,
        SupportDirectory,
        DoctorClinics,
        ScreenDevices,
        TicketLinks,
        ChartHashKey,
        ClinicalHashKey,
        CheckInCodes,
        CLOCK,
      ],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.authDb.close();
  }
}
