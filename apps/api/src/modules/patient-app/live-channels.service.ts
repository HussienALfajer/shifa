import { Injectable } from '@nestjs/common';
import type { PatientRealtimeToken } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class LiveChannels {
  readonly token: (patient: PatientPrincipal) => Promise<PatientRealtimeToken> = later;
}
