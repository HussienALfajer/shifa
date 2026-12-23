// The clinical bounded context (spec A-07; slice A-07-02 first): visits and their note drafts, a
// versioned response to a template of @shifa/clinical-templates. It owns the clinical tables; the
// queue opens a visit through this module's surface in its own transaction, charts go through the
// patients module, appointments, types and branches through theirs. Tenant work through TenantDb
// (the guard's scope); the clock from identity. Global: it provides the realtime module's
// VISIT_CHANNELS_PORT.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { PUBLISHED_VITAL_RANGES } from '@shifa/clinical-templates';
import { VISIT_CHANNELS_PORT } from '../realtime/index.ts';
import { ClinicalSettingsController } from './clinical-settings.controller.ts';
import { ClinicalSettingsService } from './clinical-settings.service.ts';
import { NoteService } from './note.service.ts';
import { VisitChannels } from './visit-channels.ts';
import { VisitsController } from './visits.controller.ts';
import { VisitsService } from './visits.service.ts';
import { VITAL_RANGE_VERSIONS, type VitalRangeVersions } from './vital-ranges.ts';
import { VitalsController } from './vitals.controller.ts';
import { VitalsService } from './vitals.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class ClinicalModule {
  /**
   * `identity`: the registered IdentityModule (CLOCK, ClinicalHashKey). `vitalRanges`: the
   * platform's published ranges, production's by default (tests add a version).
   */
  static register({
    identity,
    vitalRanges = PUBLISHED_VITAL_RANGES,
  }: {
    identity: Import;
    vitalRanges?: VitalRangeVersions;
  }): DynamicModule {
    return {
      module: ClinicalModule,
      global: true,
      imports: [identity],
      controllers: [VisitsController, VitalsController, ClinicalSettingsController],
      providers: [
        VisitsService,
        NoteService,
        VitalsService,
        ClinicalSettingsService,
        { provide: VITAL_RANGE_VERSIONS, useValue: vitalRanges },
        { provide: VISIT_CHANNELS_PORT, useClass: VisitChannels },
      ],
      exports: [VISIT_CHANNELS_PORT],
    };
  }
}
