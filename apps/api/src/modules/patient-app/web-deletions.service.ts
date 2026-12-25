import { Injectable } from '@nestjs/common';
import type {
  PhoneProof,
  ReceptionCode,
  WebDeletion,
  WebDeletionConfirm,
  WebDeletionRequest,
} from '@shifa/contracts';
import type { ProofRequest } from '../identity/index.ts';
import type { ProofDevice } from './deletion-proofs.ts';
import { later } from './later.ts';

@Injectable()
export class WebDeletions {
  readonly start: (
    body: WebDeletionRequest,
    request: ProofRequest,
  ) => Promise<{ proof: PhoneProof; cookie: string }> = later;
  readonly read: (id: string, device: ProofDevice) => Promise<WebDeletion> = later;
  readonly claim: (id: string, device: ProofDevice) => Promise<ReceptionCode> = later;
  readonly birthYear: (id: string, year: number, device: ProofDevice) => Promise<WebDeletion> =
    later;
  readonly identityClaim: (id: string, device: ProofDevice) => Promise<ReceptionCode> = later;
  readonly confirm: (
    id: string,
    body: WebDeletionConfirm,
    device: ProofDevice,
  ) => Promise<WebDeletion> = later;
}
