import { Injectable } from '@nestjs/common';
import type { FavouriteList } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class Favourites {
  readonly list: (patient: PatientPrincipal) => Promise<FavouriteList> = later;
  readonly add: (p: PatientPrincipal, address: string, slug: string) => Promise<FavouriteList> =
    later;
  readonly remove: (p: PatientPrincipal, address: string, slug: string) => Promise<FavouriteList> =
    later;
}
