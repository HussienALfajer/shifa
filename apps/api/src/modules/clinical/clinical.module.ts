// The clinical bounded context (spec A-07; slice A-07-02 first): visits and their note drafts, a
// versioned response to a template of @shifa/clinical-templates. It owns the clinical tables; the
// queue opens a visit through this module's surface in its own transaction, charts go through the
// patients module, appointments, types and branches through theirs. Tenant work through TenantDb
// (the guard's scope); the clock from identity. Global: it provides the realtime module's
// VISIT_CHANNELS_PORT.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { VISIT_CHANNELS_PORT } from '../realtime/index.ts';
import { NoteService } from './note.service.ts';
import { VisitChannels } from './visit-channels.ts';
import { VisitsController } from './visits.controller.ts';
import { VisitsService } from './visits.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class ClinicalModule {
  /** `identity`: the registered IdentityModule (CLOCK). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: ClinicalModule,
      global: true,
      imports: [identity],
      controllers: [VisitsController],
      providers: [
        VisitsService,
        NoteService,
        { provide: VISIT_CHANNELS_PORT, useClass: VisitChannels },
      ],
      exports: [VISIT_CHANNELS_PORT],
    };
  }
}
