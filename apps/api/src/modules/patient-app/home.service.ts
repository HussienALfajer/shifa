import { Injectable } from '@nestjs/common';
import type { PatientHome } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class Homes {
  readonly read: (patient: PatientPrincipal) => Promise<PatientHome> = later;
}
