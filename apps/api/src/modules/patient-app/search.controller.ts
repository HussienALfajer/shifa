// Finding a doctor without an account, keeping some with one, and what the app asks of itself (spec
// A-11b criteria 13, 34, 60; slice A-11b-04). What is searched for comes in the body and is kept nowhere.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AppConfig,
  type DoctorSearchResult,
  type FavouriteList,
  type PublicPlaces,
  patientFavouriteAdd,
  patientFavouriteRemove,
  patientFavourites,
  publicAppConfig,
  publicDoctorSearch,
  publicPlaces,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import { CurrentPatient, PatientOnly, type PatientPrincipal, Public } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PATIENT_APP_OPTIONS, type PatientAppConfig } from '../patient-account/index.ts';
import { DoctorSearches } from './doctor-search.service.ts';
import { Favourites } from './favourites.service.ts';

@Controller('public')
export class DoctorSearchController {
  constructor(
    @Inject(DoctorSearches) private readonly searches: DoctorSearches,
    @Inject(PATIENT_APP_OPTIONS) private readonly app: PatientAppConfig,
  ) {}

  @Public()
  @Contract(publicDoctorSearch)
  @HttpCode(200)
  @Post('doctors/search')
  search(
    @Body() body: RequestBody<typeof publicDoctorSearch>,
    @ClientRequest() request: RequestMeta,
  ): Promise<DoctorSearchResult> {
    return this.searches.search(body, request.ip);
  }

  @Public()
  @Contract(publicPlaces)
  @Get('places')
  places(@ClientRequest() request: RequestMeta): Promise<PublicPlaces> {
    return this.searches.places(request.ip);
  }

  @Public()
  @Contract(publicAppConfig)
  @Get('app-config')
  config(@Query() _query: RequestQuery<typeof publicAppConfig>): AppConfig {
    const { oldest, latest, maintenanceUntil, supportPhone, minSdk } = this.app;
    return {
      oldest,
      latest,
      maintenanceUntil: maintenanceUntil?.toISOString() ?? null,
      supportPhone,
      ...(minSdk === undefined ? {} : { minSdk }),
    };
  }
}

@Controller('patient/favourites')
export class FavouritesController {
  constructor(@Inject(Favourites) private readonly favourites: Favourites) {}

  @PatientOnly()
  @Contract(patientFavourites)
  @Get()
  list(@CurrentPatient() patient: PatientPrincipal): Promise<FavouriteList> {
    return this.favourites.list(patient);
  }

  @PatientOnly()
  @Contract(patientFavouriteAdd)
  @Put(':address/:doctorSlug')
  add(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientFavouriteAdd>,
  ): Promise<FavouriteList> {
    return this.favourites.add(patient, params.address, params.doctorSlug);
  }

  @PatientOnly()
  @Contract(patientFavouriteRemove)
  @Delete(':address/:doctorSlug')
  remove(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientFavouriteRemove>,
  ): Promise<FavouriteList> {
    return this.favourites.remove(patient, params.address, params.doctorSlug);
  }
}
