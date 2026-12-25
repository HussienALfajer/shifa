// Vitest's global setup: one `next build` for every test file.
import { run } from './serve.ts';

export default async function build(): Promise<void> {
  const built = run('scripts/build.mjs');
  let log = '';
  built.stdout.on('data', (d) => (log += String(d)));
  built.stderr.on('data', (d) => (log += String(d)));
  const code = await new Promise((resolve) => built.on('close', resolve));
  if (code !== 0) throw new Error(`next build failed:\n${log}`);
}
