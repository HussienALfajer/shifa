// The files bounded context (spec A-07 criteria 23, 24; ADR-0054; slice A-07-08): the clinics' files
// in Garage, encrypted here, and their resumable upload. It owns `tenant_storage`, `upload_session`
// and `stored_file`; other modules take, link and read a file through `StoredFiles`. Global: the
// clinical module attaches files (A-07-09) and billing's expenses take a photo. Charts are asked
// through the patients module; the clock is identity's.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { FileStorage, type StorageConfig } from '@shifa/storage';
import { ClinicStorage, FILE_STORAGE } from './clinic-storage.ts';
import { ExportStorage } from './export-parts.ts';
import { FilesController } from './files.controller.ts';
import { StoredFiles } from './stored-files.service.ts';
import { UploadCleaner } from './upload-cleaner.ts';
import { UploadsService } from './uploads.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class FilesModule {
  /** `storage` unset: the upload routes answer 503 `service_unavailable`. */
  static register({
    identity,
    storage,
  }: {
    identity: Import;
    storage?: StorageConfig | undefined;
  }): DynamicModule {
    return {
      module: FilesModule,
      global: true,
      imports: [identity],
      controllers: [FilesController],
      providers: [
        { provide: FILE_STORAGE, useFactory: () => (storage ? new FileStorage(storage) : null) },
        ClinicStorage,
        UploadCleaner,
        UploadsService,
        StoredFiles,
        ExportStorage,
      ],
      exports: [StoredFiles, ExportStorage],
    };
  }
}
