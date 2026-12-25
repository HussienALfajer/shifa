import { Injectable } from '@nestjs/common';
import type { PersonHealth, SaveHealth, SaveHealthSharing } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class HealthAnswers {
  readonly read: (patient: PatientPrincipal, personId: string) => Promise<PersonHealth> = later;
  readonly save: (
    patient: PatientPrincipal,
    personId: string,
    body: SaveHealth,
    requestId: string,
  ) => Promise<PersonHealth> = later;
  readonly share: (
    patient: PatientPrincipal,
    personId: string,
    body: SaveHealthSharing,
    requestId: string,
  ) => Promise<PersonHealth> = later;
}
