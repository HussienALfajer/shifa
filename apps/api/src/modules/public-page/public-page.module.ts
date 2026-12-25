// The public-page bounded context (spec A-11a; ADR-0063; slice A-11a-02): what a clinic publishes to
// strangers, the owner's and the doctor's say in it, what each schedule offers online, and the
// public site's reads. It owns `public_page`, `public_address`, `published_clinic`,
// `published_doctor`, `public_visit_daily`, `doctor_listing`, `doctor_photo` and `online_rule`, and writes the doctor's
// text and photo on `doctor_profile`.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import type { PlatformDb } from '@shifa/db';
import { ClinicAddressController } from './clinic-address.controller.ts';
import { ClinicAddressService, PUBLIC_PAGE_PLATFORM_DB } from './clinic-address.service.ts';
import { PublishedCopies } from './copies.service.ts';
import { DoctorIndex, KEEP_DOCTOR_INDEX } from './doctor-index.ts';
import { MAP_TILES_PATH, MapTiles } from './map-tiles.ts';
import { MyProfileController } from './my-profile.controller.ts';
import { MyProfileService } from './my-profile.service.ts';
import { OnlineRulesController } from './online-rules.controller.ts';
import { OnlineRulesService } from './online-rules.service.ts';
import { OwnerPageController } from './owner-page.controller.ts';
import { OwnerPageService } from './owner-page.service.ts';
import { PublicSiteController } from './public-site.controller.ts';
import { PublicSiteService } from './public-site.service.ts';
import { BOOKING_WEB_URL, DEFAULT_BOOKING_WEB_URL } from './site-origin.ts';
import { PublicTimes } from './times.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class PublicPageModule {
  /**
   * `identity`: the registered IdentityModule (CLOCK, DoctorClinics); `entitlements`: the registered
   * EntitlementsModule; `mapTilesPath` unset: the map's tiles answer 503.
   */
  static register({
    platformDb,
    identity,
    entitlements,
    mapTilesPath,
    bookingWebUrl = DEFAULT_BOOKING_WEB_URL,
    keepIndex = false,
  }: {
    platformDb: PlatformDb;
    identity: Import;
    entitlements: Import;
    mapTilesPath?: string | undefined;
    bookingWebUrl?: string | undefined;
    /** Keeps the search's nearest free times by itself (production); see doctor-index.ts. */
    keepIndex?: boolean | undefined;
  }): DynamicModule {
    return {
      module: PublicPageModule,
      imports: [identity, entitlements],
      controllers: [
        PublicSiteController,
        OwnerPageController,
        MyProfileController,
        OnlineRulesController,
        ClinicAddressController,
      ],
      providers: [
        { provide: PUBLIC_PAGE_PLATFORM_DB, useValue: platformDb },
        { provide: MAP_TILES_PATH, useValue: mapTilesPath ?? null },
        { provide: BOOKING_WEB_URL, useValue: bookingWebUrl },
        PublishedCopies,
        PublicTimes,
        { provide: KEEP_DOCTOR_INDEX, useValue: keepIndex },
        DoctorIndex,
        PublicSiteService,
        MapTiles,
        OwnerPageService,
        MyProfileService,
        OnlineRulesService,
        ClinicAddressService,
      ],
      // What the booking engine books from (A-11a-04).
      exports: [PublishedCopies, PublicTimes, DoctorIndex],
    };
  }
}
