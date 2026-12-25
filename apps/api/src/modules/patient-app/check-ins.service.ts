import { Injectable } from '@nestjs/common';
import type { CheckInRequest, CheckInResult } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class CheckIns {
  readonly arrive: (
    patient: PatientPrincipal,
    body: CheckInRequest,
    requestId: string,
  ) => Promise<CheckInResult> = later;
}
