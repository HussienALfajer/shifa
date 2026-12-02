#!/usr/bin/env node
// `pnpm realtime:up | realtime:down`: the local Centrifugo + Valkey stack (infra/realtime,
// docs/process/realtime.md). The logic is in lib/realtime.mjs; this file only connects it to the
// real file system and child processes (lib/stack-io.mjs).
import { join } from 'node:path';
import { realtime } from './lib/realtime.mjs';
import { createStackIo } from './lib/stack-io.mjs';

const io = createStackIo(join(import.meta.dirname, '..'), 'realtime');

process.exitCode = await realtime(process.argv.slice(2), io);
