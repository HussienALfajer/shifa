#!/usr/bin/env node
// `pnpm whatsapp:up | whatsapp:down`: the local WhatsApp gateway (infra/whatsapp,
// docs/process/whatsapp-gateway.md). The logic is in lib/whatsapp.mjs; this file only connects it to
// the real file system and child processes (lib/stack-io.mjs).
import { join } from 'node:path';
import { createStackIo } from './lib/stack-io.mjs';
import { whatsapp } from './lib/whatsapp.mjs';

const io = createStackIo(join(import.meta.dirname, '..'), 'whatsapp');

process.exitCode = await whatsapp(process.argv.slice(2), io);
