// Public surface of the files module: other code imports from here, never from its files.
export { FilesModule } from './files.module.ts';
export {
  type FileBytes,
  type NamedFile,
  type OpenFile,
  type PrintPurpose,
  StoredFiles,
} from './stored-files.service.ts';
export { UploadCleaner } from './upload-cleaner.ts';
