// The modules that say whether a message is still true, for the services of members' lists
// (slice A-09-04).
import { Inject, Injectable } from '@nestjs/common';
import {
  INSTALLMENTS_PORT,
  type InstallmentsPort,
  type TruthPorts,
  UNBOOKED_FOLLOW_UPS_PORT,
  type UnbookedFollowUpsPort,
} from './ports.ts';

@Injectable()
export class Truth implements TruthPorts {
  constructor(
    @Inject(INSTALLMENTS_PORT) readonly installments: InstallmentsPort,
    @Inject(UNBOOKED_FOLLOW_UPS_PORT) readonly followUps: UnbookedFollowUpsPort,
  ) {}
}
