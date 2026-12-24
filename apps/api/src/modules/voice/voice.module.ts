// The waiting room's voice (spec A-10; ADR-0059; slice A-10-02): the packs the super admin uploads,
// has heard and publishes, on the shifa_platform pool, and the sound of a published clip. The queue
// module reads what may be played through this module's surface.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import type { PlatformDb } from '@shifa/db';
import { ClipSounds } from './clip-sound.service.ts';
import { PackChecks } from './pack-check.service.ts';
import { VoicePacks } from './packs.service.ts';
import { VOICE_PLATFORM_DB } from './tokens.ts';
import { VoicePackUploads } from './uploads.service.ts';
import { VoiceClipsController, VoicePacksController } from './voice.controller.ts';

@Module({})
export class VoiceModule {
  /** `identity`: the registered IdentityModule (SupportDirectory for names, CLOCK). */
  static register({
    platformDb,
    identity,
  }: {
    platformDb: PlatformDb;
    identity: NonNullable<ModuleMetadata['imports']>[number];
  }): DynamicModule {
    return {
      module: VoiceModule,
      imports: [identity],
      controllers: [VoicePacksController, VoiceClipsController],
      providers: [
        { provide: VOICE_PLATFORM_DB, useValue: platformDb },
        PackChecks,
        VoicePackUploads,
        VoicePacks,
        ClipSounds,
      ],
    };
  }
}
