#!/usr/bin/env node
// `node scripts/database.mjs …`: the database of a deployment (infra/database,
// docs/process/production-database.md). The logic is in lib/database*.mjs; this file only connects it
// to the real file system and child processes (lib/stack-io.mjs).
import { join } from 'node:path';
import { databaseCommand } from './lib/database.mjs';
import { rehearse } from './lib/database-rehearsal.mjs';
import { createStackIo } from './lib/stack-io.mjs';

const argv = process.argv.slice(2);
const io = createStackIo(join(import.meta.dirname, '..'), 'database');

process.exitCode =
  argv[0] === 'rehearse' ? await rehearse(io, argv.slice(1)) : await databaseCommand(argv, io);
