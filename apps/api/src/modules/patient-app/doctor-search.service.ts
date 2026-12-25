import { Injectable } from '@nestjs/common';
import type { DoctorSearch, DoctorSearchResult, PublicPlaces } from '@shifa/contracts';
import { later } from './later.ts';

@Injectable()
export class DoctorSearches {
  readonly search: (body: DoctorSearch, ip: string) => Promise<DoctorSearchResult> = later;
  readonly places: (ip: string) => Promise<PublicPlaces> = later;
}
