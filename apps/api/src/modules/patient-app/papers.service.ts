import { Injectable } from '@nestjs/common';
import type { PaperDetail, PaperList } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class Papers {
  readonly list: (
    patient: PatientPrincipal,
    query: { personId?: string | undefined; cursor?: string | undefined },
  ) => Promise<PaperList> = later;
  readonly one: (patient: PatientPrincipal, id: string, requestId: string) => Promise<PaperDetail> =
    later;
  readonly file: (
    patient: PatientPrincipal,
    id: string,
    requestId: string,
  ) => Promise<{ bytes: Buffer; mime: string }> = later;
}
