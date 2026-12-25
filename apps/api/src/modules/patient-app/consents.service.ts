import { Injectable } from '@nestjs/common';
import type { AccountPerson, ConsentCode, FileViewerList, TypeConsentCode } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class Consents {
  readonly type: (
    patient: PatientPrincipal,
    personId: string,
    body: TypeConsentCode,
    requestId: string,
  ) => Promise<AccountPerson> = later;
  readonly give: (patient: PatientPrincipal, commandId: string) => Promise<ConsentCode> = later;
  readonly endCode: (patient: PatientPrincipal) => Promise<void> = later;
  readonly viewers: (patient: PatientPrincipal) => Promise<FileViewerList> = later;
  readonly end: (
    patient: PatientPrincipal,
    id: string,
    requestId: string,
  ) => Promise<FileViewerList> = later;
}
