// The verification bounded context (spec A-11a criteria 1 to 7, 48 to 51, 63; ADR-0063; slice
// A-11a-02): a doctor's papers and request, the platform's decision on them for every clinic, and
// its look at branches' places. It owns `doctor_verification` and `verification_paper`, writes the
// standing on `doctor_profile`, and answers `branch_place_check`. The papers are in the platform's
// own store under its own key; nothing of a clinic opens them.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import type { PlatformDb } from '@shifa/db';
import { FileStorage, type StorageConfig } from '@shifa/storage';
import { DecisionsService } from './decisions.service.ts';
import { DoctorBell } from './doctor-bell.ts';
import { MyVerificationController } from './my-verification.controller.ts';
import { MyVerificationService } from './my-verification.service.ts';
import { PaperCleaner } from './paper-cleaner.ts';
import { PAPER_FILE_STORAGE, PaperStorage } from './paper-storage.ts';
import { PapersService } from './papers.service.ts';
import { PlacesService } from './places.service.ts';
import { PlatformQueue } from './platform-queue.service.ts';
import { PlatformVerificationController } from './platform-verification.controller.ts';
import { ReviewService } from './review.service.ts';
import { VERIFICATION_PLATFORM_DB } from './tokens.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class VerificationModule {
  /** `storage` unset: sending and opening a paper answer 503 `service_unavailable`. */
  static register({
    platformDb,
    identity,
    storage,
  }: {
    platformDb: PlatformDb;
    identity: Import;
    storage?: StorageConfig | undefined;
  }): DynamicModule {
    return {
      module: VerificationModule,
      imports: [identity],
      controllers: [MyVerificationController, PlatformVerificationController],
      providers: [
        { provide: VERIFICATION_PLATFORM_DB, useValue: platformDb },
        {
          provide: PAPER_FILE_STORAGE,
          useFactory: () => (storage ? new FileStorage(storage) : null),
        },
        PaperStorage,
        MyVerificationService,
        PapersService,
        PlatformQueue,
        ReviewService,
        DecisionsService,
        PlacesService,
        PaperCleaner,
        DoctorBell,
      ],
    };
  }
}
