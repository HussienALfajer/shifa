import { Injectable } from '@nestjs/common';
import type { FileOpeningList } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class FileOpenings {
  readonly list: (
    patient: PatientPrincipal,
    personId: string,
    cursor: string | undefined,
  ) => Promise<FileOpeningList> = later;
}
