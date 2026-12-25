// The public site's routes (spec A-11a; ADR-0063; slice A-11a-02): `@Public()`, reads only but for
// the visit's count. Every answer is what the clinic and its doctors chose to publish: no person's
// row, id of a member or number of a patient is ever in one (test/public-page/public-leaks).
import {
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  type PrivacyText,
  type PublicClinic,
  type PublicDoctorPage,
  type PublicFreeTime,
  type PublicNextList,
  type PublicTypeList,
  publicClinic,
  publicClinicNext,
  publicClinicVisit,
  publicDoctor,
  publicDoctorFreeTime,
  publicDoctorPhoto,
  publicDoctorTypes,
  publicMapTile,
  publicPrivacy,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import { Public } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PROOF_COOKIE } from '../identity/index.ts';
import { MapTiles } from './map-tiles.ts';
import { PRIVACY_TEXT } from './privacy-text.ts';
import { PublicSiteService } from './public-site.service.ts';

@Controller('public')
export class PublicSiteController {
  constructor(
    @Inject(PublicSiteService) private readonly site: PublicSiteService,
    @Inject(MapTiles) private readonly map: MapTiles,
  ) {}

  @Public()
  @Contract(publicClinic)
  @Get('clinics/:address')
  clinic(
    @Param() params: RequestParams<typeof publicClinic>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PublicClinic> {
    return this.site.clinic(params.address, request.ip);
  }

  @Public()
  @Contract(publicClinicNext)
  @Get('clinics/:address/next')
  next(
    @Param() params: RequestParams<typeof publicClinicNext>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PublicNextList> {
    return this.site.next(params.address, request.ip);
  }

  @Public()
  @Contract(publicDoctor)
  @Get('clinics/:address/doctors/:slug')
  doctor(
    @Param() params: RequestParams<typeof publicDoctor>,
    @Query() query: RequestQuery<typeof publicDoctor>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PublicDoctorPage> {
    return this.site.doctor(params, query.branch, request.ip);
  }

  @Public()
  @Contract(publicDoctorPhoto)
  @Header('X-Content-Type-Options', 'nosniff')
  @Get('clinics/:address/doctors/:slug/photo/:photoId')
  async photo(
    @Param() params: RequestParams<typeof publicDoctorPhoto>,
    @ClientRequest() request: RequestMeta,
  ): Promise<StreamableFile> {
    const bytes = await this.site.photo(params, params.photoId, request.ip);
    return new StreamableFile(bytes, { type: 'image/jpeg', length: bytes.length });
  }

  @Public()
  @Contract(publicDoctorTypes)
  @Get('clinics/:address/doctors/:slug/types')
  types(
    @Param() params: RequestParams<typeof publicDoctorTypes>,
    @Query() query: RequestQuery<typeof publicDoctorTypes>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PublicTypeList> {
    return this.site.types(params, query.branch, request.ip);
  }

  @Public()
  @Contract(publicDoctorFreeTime)
  @Get('clinics/:address/doctors/:slug/free-time')
  freeTime(
    @Param() params: RequestParams<typeof publicDoctorFreeTime>,
    @Query() query: RequestQuery<typeof publicDoctorFreeTime>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PublicFreeTime> {
    return this.site.freeTime(params, query, request.ip, request.cookie(PROOF_COOKIE));
  }

  @Public()
  @Contract(publicClinicVisit)
  @HttpCode(204)
  @Post('clinics/:address/visits')
  visit(
    @Param() params: RequestParams<typeof publicClinicVisit>,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    return this.site.visit(params.address, request.ip, request.userAgent ?? null);
  }

  @Public()
  @Contract(publicPrivacy)
  @Get('privacy')
  privacy(@ClientRequest() request: RequestMeta): PrivacyText {
    this.site.limit('reads', request.ip);
    return PRIVACY_TEXT;
  }

  @Public()
  @Contract(publicMapTile)
  @Get('map/tiles/:z/:x/:y')
  async tile(
    @Param() { z, x, y }: RequestParams<typeof publicMapTile>,
    @ClientRequest() request: RequestMeta,
  ): Promise<StreamableFile> {
    this.site.limit('tiles', request.ip);
    const bytes = await this.map.tile(z, x, y);
    return new StreamableFile(bytes, {
      type: 'application/vnd.mapbox-vector-tile',
      length: bytes.length,
    });
  }
}
