import { Injectable } from '@nestjs/common';
import type { MyDeviceList, SaveDevice, TestPush, ThisDevice } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class Devices {
  readonly list: (patient: PatientPrincipal) => Promise<MyDeviceList> = later;
  readonly end: (p: PatientPrincipal, id: string, requestId: string) => Promise<MyDeviceList> =
    later;
  readonly save: (patient: PatientPrincipal, body: SaveDevice) => Promise<ThisDevice> = later;
  readonly test: (patient: PatientPrincipal) => Promise<TestPush> = later;
  readonly receipts: (patient: PatientPrincipal, ids: readonly string[]) => Promise<void> = later;
}
