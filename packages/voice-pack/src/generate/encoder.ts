// Ogg Opus by ffmpeg: the one on the PATH, or the one inside the speech engine's own container, so
// that the owner's machine needs nothing but Docker.
import { spawn } from 'node:child_process';
import type { Sound } from './wav.ts';

export type Encoder = (sound: Sound) => Promise<Buffer>;

/** `container`: run it there. The same samples always give the same bytes. */
export function ffmpeg(container?: string): Encoder {
  return (sound) =>
    new Promise((resolve, reject) => {
      const args = [
        ...['-hide_banner', '-loglevel', 'error', '-f', 'f32le', '-ar', String(sound.rate)],
        ...['-ac', '1', '-i', 'pipe:0', '-c:a', 'libopus', '-b:a', '32k', '-ar', '24000'],
        ...['-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact'],
        ...['-f', 'ogg', 'pipe:1'],
      ];
      const child = container
        ? spawn('docker', ['exec', '-i', container, 'ffmpeg', ...args])
        : spawn('ffmpeg', args);
      const out: Buffer[] = [];
      let said = '';
      child.stdout.on('data', (part: Buffer) => out.push(part));
      child.stderr.on('data', (part: Buffer) => {
        said += part.toString();
      });
      child.on('error', reject);
      // A broken pipe is told by the exit code.
      child.stdin.on('error', () => undefined);
      child.on('close', (code) => {
        if (code === 0) resolve(Buffer.concat(out));
        else reject(new Error(`ffmpeg failed (${String(code)}): ${said.trim()}`));
      });
      child.stdin.end(
        Buffer.from(sound.samples.buffer, sound.samples.byteOffset, sound.samples.byteLength),
      );
    });
}
