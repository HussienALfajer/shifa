import { Injectable } from '@nestjs/common';
import type {
  AccountDeletion,
  DeleteAccountRequest,
  DeletionPlan,
  DeletionProof,
  PhoneProof,
  ProofWay,
  ReceptionCode,
} from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import type { ProofRequest } from '../identity/index.ts';
import type { ProofDevice } from './deletion-proofs.ts';
import { later } from './later.ts';

@Injectable()
export class Deletions {
  readonly plan: (accountId: string) => Promise<DeletionPlan> = later;
  readonly prove: (
    patient: PatientPrincipal,
    way: ProofWay | undefined,
    request: ProofRequest,
  ) => Promise<{ proof: PhoneProof; cookie: string }> = later;
  readonly proof: (
    patient: PatientPrincipal,
    id: string,
    device: ProofDevice,
  ) => Promise<DeletionProof> = later;
  readonly claim: (
    patient: PatientPrincipal,
    id: string,
    device: ProofDevice,
  ) => Promise<ReceptionCode> = later;
  readonly ask: (
    patient: PatientPrincipal,
    body: DeleteAccountRequest,
    device: ProofDevice,
  ) => Promise<AccountDeletion> = later;
}
