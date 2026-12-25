#!/usr/bin/env node
// Starts the built patient app on the attached emulator (spec A-11b, criterion 32). It must reach
// its first screen at each cold start and open the same store again, which takes the key in Android's
// keystore: that part runs nowhere else. The start time is recorded only: an emulator on a CI
// machine is not a phone with 2-3 GB of memory.
//   node scripts/check-app-start.mjs <apk>
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { median, totalTime } from './lib/apk-size.mjs';

const APP = 'app.shifa.patient';
const STARTS = 5;
// The words of the welcome, which a phone without an account opens on, and of the screen of a store
// that did not open.
const WELCOME = 'ابدأ برقم هاتفك';
const FAILED = 'حدث خطأ';

const adb = (...args) =>
  execFileSync('adb', args, { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024 });

/** What is on the screen, as Android's accessibility tree; empty while it is still moving. */
function screen() {
  try {
    adb('shell', 'uiautomator', 'dump', '/sdcard/screen.xml');
    return adb('shell', 'cat', '/sdcard/screen.xml');
  } catch {
    return '';
  }
}

/** The random first bytes of the store: a lost key makes a new file, and nothing else would show. */
function storeSalt() {
  const path = adb('shell', `find /data/data/${APP} -name shifa.db`).trim();
  const salt = adb('shell', `head -c 16 '${path}' | xxd -p`).trim();
  if (!/^[0-9a-f]{32}$/.test(salt)) throw new Error('no store on the phone');
  return salt;
}

async function firstScreen() {
  let last = '';
  for (let i = 0; i < 15; i += 1) {
    const seen = screen();
    if (seen.includes(FAILED)) throw new Error('the store did not open');
    if (seen.includes(WELCOME)) return;
    last = seen || last;
    await sleep(1000);
  }
  const words = [...last.matchAll(/(?:text|content-desc)="([^"]+)"/g)].map((match) => match[1]);
  throw new Error(`the first screen did not come, but: ${words.join(' | ') || 'nothing'}`);
}

const [apk] = process.argv.slice(2);
if (!apk) throw new Error('usage: check-app-start.mjs <apk>');
// The emulator's image has no Google apps, so its shell may read the app's folder.
adb('root');
adb('wait-for-device');
adb('install', '-r', apk);
adb('logcat', '-c');
const times = [];
const salts = new Set();
try {
  for (let i = 0; i < STARTS; i += 1) {
    adb('shell', 'am', 'force-stop', APP);
    const time = totalTime(adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`));
    if (time === undefined) throw new Error('Android did not start the app');
    times.push(time);
    await firstScreen();
    salts.add(storeSalt());
  }
  if (salts.size !== 1) throw new Error('a start made a new store: the key was lost');
} catch (error) {
  // No patient data can be in it: this app has never met a server.
  process.stdout.write(adb('logcat', '-d', '-t', '400', '*:W'));
  throw error;
}
const line = `Cold start on the CI emulator: ${median(times)} ms (median of ${times.join(', ')})`;
process.stdout.write(`${line}\n`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Patient app start\n\n${line}\n`);
}
