// The platform's clinical lists (spec A-07 criteria 60, 61; slice A-07-04): the super admin's
// routes on the shifa_platform pool. The clinical module reads what is live through this module's
// surface, in its own transaction.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import type { PlatformDb } from '@shifa/db';
import { ClinicalListsController } from './clinical-lists.controller.ts';
import { CLINICAL_CONTENT, type ClinicalContent, PUBLISHED_CONTENT } from './content.ts';
import { CLINICAL_LISTS_PLATFORM_DB, PlatformClinicalLists } from './platform-lists.service.ts';

@Module({})
export class ClinicalListsModule {
  /**
   * `identity`: the registered IdentityModule (SupportDirectory for names, CLOCK). `content`:
   * production's published versions by default (tests add their own).
   */
  static register({
    platformDb,
    identity,
    content = PUBLISHED_CONTENT,
  }: {
    platformDb: PlatformDb;
    identity: NonNullable<ModuleMetadata['imports']>[number];
    content?: ClinicalContent | undefined;
  }): DynamicModule {
    return {
      module: ClinicalListsModule,
      imports: [identity],
      controllers: [ClinicalListsController],
      providers: [
        { provide: CLINICAL_LISTS_PLATFORM_DB, useValue: platformDb },
        { provide: CLINICAL_CONTENT, useValue: content },
        PlatformClinicalLists,
      ],
      exports: [CLINICAL_CONTENT],
    };
  }
}
