#!/usr/bin/env node
// `pnpm storage:up | storage:down`: the local Garage for the clinics' files (infra/storage,
// docs/process/file-storage.md). The logic is in lib/storage.mjs; this file only connects it to the
// real file system and child processes (lib/stack-io.mjs).
import { join } from 'node:path';
import { createStackIo } from './lib/stack-io.mjs';
import { storage } from './lib/storage.mjs';

const io = createStackIo(join(import.meta.dirname, '..'), 'storage');

process.exitCode = await storage(process.argv.slice(2), io);
