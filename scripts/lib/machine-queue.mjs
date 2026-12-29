// One heavy check at a time on this computer, across worktrees and across projects. Two at once
// take longer than one after the other and time tests out, and no project's own lock sees the
// others. The owner's projects share only the file below and its format: { pid, command, started }
// as JSON. Each has its own code for it, so a change of the path or the format goes to all.
//
// It limits load and protects nothing: whoever waited too long, or cannot write the file, runs.

import {
  linkSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir, uptime } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

export const QUEUE_FILE = join(homedir(), '.cache', 'heavy-check', 'lock');

/** Set for what a check starts, so that a check inside a check never waits for itself. */
const HELD = 'HEAVY_CHECK_HELD';
/**
 * No check takes this long. Windows soon gives the id of a killed one to another process: known
 * from its start after a restart of the computer, otherwise only from this age.
 */
const STALE_AFTER_MS = 3 * 60 * 60 * 1000;

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

/** Of a check that can still be running: not too old, and begun since the computer started. */
function isRecent(started) {
  const age = Date.now() - Date.parse(started ?? '');
  return age < STALE_AFTER_MS && age < uptime() * 1000 + 5000; // 5 s for the clocks' rounding
}

function read(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Removes the file only while it still says `text`: renamed first, so one process wins. */
function removeIfStill(file, text) {
  const moved = `${file}.${process.pid}.removing`;
  try {
    renameSync(file, moved);
  } catch {
    return; // released meanwhile
  }
  try {
    if (read(moved) !== text) linkSync(moved, file); // a fresh one: put it back
  } catch {
    // Another check took the place meanwhile.
  } finally {
    rmSync(moved, { force: true });
  }
}

/** One attempt: null when taken, otherwise who holds it. */
function tryOnce(file, mine) {
  const pending = `${file}.${process.pid}`;
  writeFileSync(pending, mine);
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        linkSync(pending, file); // whole or not at all, and only when there is none
        return null;
      } catch (err) {
        if (err?.code !== 'EEXIST') throw err;
      }
      const seen = read(file);
      if (seen === null) continue; // released meanwhile
      const holder = parse(seen);
      if (holder && isAlive(holder.pid) && isRecent(holder.started)) return holder;
      removeIfStill(file, seen);
    }
    return parse(read(file)) ?? {};
  } finally {
    rmSync(pending, { force: true });
  }
}

/**
 * Waits for this computer's turn and keeps it until the process ends.
 * @param {string} command what the others read while they wait, project first
 * @param {{ waitMs?: number, pollMs?: number, file?: string, env?: NodeJS.ProcessEnv,
 *   onWait?: (holder: { pid?: number, command?: string, started?: string }) => void }} [options]
 *   `onWait` hears each new holder once
 * @returns {Promise<'turn' | 'late' | 'none'>} `late`: another check still runs after `waitMs`;
 *   `none`: no queue here (CI, inside another check, or the file cannot be written)
 */
export async function waitForTurn(
  command,
  {
    waitMs = 30 * 60 * 1000,
    pollMs = 2000,
    file = QUEUE_FILE,
    env = process.env,
    onWait = () => {},
  } = {},
) {
  if (env.CI || env[HELD]) return 'none';
  const deadline = Date.now() + waitMs;
  let told;
  try {
    mkdirSync(dirname(file), { recursive: true });
    for (;;) {
      const mine = JSON.stringify({
        pid: process.pid,
        command,
        started: new Date().toISOString(),
      });
      const holder = tryOnce(file, mine);
      if (!holder) {
        env[HELD] = String(process.pid);
        process.once('exit', () => {
          try {
            if (read(file) === mine) unlinkSync(file);
          } catch {
            // It stays, and the next check takes it over: this process is gone then.
          }
        });
        return 'turn';
      }
      if (Date.now() >= deadline) {
        env[HELD] = String(process.pid); // what it starts anyway must not wait again
        return 'late';
      }
      const name = `${holder.pid} ${holder.started}`;
      if (name !== told) onWait(holder);
      told = name;
      await sleep(Math.min(pollMs, Math.max(1, deadline - Date.now())));
    }
  } catch {
    return 'none'; // a home folder that cannot be written never stops a check
  }
}
