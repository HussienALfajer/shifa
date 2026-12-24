#!/usr/bin/env node
// `pnpm pdf:up | pdf:down`: the local PDF service of issued documents (infra/pdf,
// docs/process/pdf-service.md). The logic is in lib/pdf.mjs; this file only connects it to the real
// file system and child processes (lib/stack-io.mjs).
import { join } from 'node:path';
import { pdf } from './lib/pdf.mjs';
import { createStackIo } from './lib/stack-io.mjs';

const io = createStackIo(join(import.meta.dirname, '..'), 'pdf');

process.exitCode = await pdf(process.argv.slice(2), io);
