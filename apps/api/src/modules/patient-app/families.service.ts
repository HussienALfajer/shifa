import { Injectable } from '@nestjs/common';
import type {
  AccountPerson,
  AddAccountPerson,
  ChangeAccountPerson,
  PersonList,
  SaveSelfRequest,
} from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class Families {
  readonly list: (patient: PatientPrincipal) => Promise<PersonList> = later;
  readonly add: (patient: PatientPrincipal, body: AddAccountPerson) => Promise<AccountPerson> =
    later;
  readonly saveSelf: (
    patient: PatientPrincipal,
    body: SaveSelfRequest,
    requestId: string,
  ) => Promise<AccountPerson> = later;
  readonly change: (
    patient: PatientPrincipal,
    id: string,
    body: ChangeAccountPerson,
    requestId: string,
  ) => Promise<AccountPerson> = later;
  readonly remove: (patient: PatientPrincipal, id: string, requestId: string) => Promise<void> =
    later;
  readonly unlink: (patient: PatientPrincipal, id: string, requestId: string) => Promise<void> =
    later;
}
