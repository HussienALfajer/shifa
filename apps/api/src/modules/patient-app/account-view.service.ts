// «حسابي» (spec A-11b criteria 6, 43, 52; slice A-11b-04): the account with how much is behind each of its
// rows. One that is being deleted says when it goes, and nothing else of it.
import { Inject, Injectable } from '@nestjs/common';
import type { PatientSession } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { PatientAccounts, PatientSessions } from '../patient-account/index.ts';
import { Consents } from './consents.service.ts';
import { HealthAnswers } from './health-answers.service.ts';

@Injectable()
export class AccountViews {
  constructor(
    @Inject(PatientAccounts) private readonly accounts: PatientAccounts,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(Consents) private readonly consents: Consents,
    @Inject(HealthAnswers) private readonly health: HealthAnswers,
  ) {}

  async session(patient: PatientPrincipal): Promise<PatientSession> {
    const { accountId } = patient;
    const head = await this.accounts.session(patient);
    if (patient.deletesOn !== null) {
      return { ...head, family: 0, fileViewers: 0, sharedClinics: 0, devices: 0 };
    }
    const [fileViewers, sharedClinics, sessions] = await Promise.all([
      this.consents.countViewers(accountId),
      this.health.countShared(accountId),
      this.sessions.list(accountId),
    ]);
    const family = head.persons.filter((p) => p.relation !== 'self').length;
    return { ...head, family, fileViewers, sharedClinics, devices: sessions.length };
  }
}
