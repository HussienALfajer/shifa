import { Injectable } from '@nestjs/common';
import type { PatientSession } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class AccountViews {
  readonly session: (patient: PatientPrincipal) => Promise<PatientSession> = later;
}
