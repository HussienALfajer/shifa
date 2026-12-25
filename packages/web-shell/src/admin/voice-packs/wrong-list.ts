// The list of wrong clips as a file (slice A-10-05; spec A-10 criterion 44): what the generator reads to
// make them again, a key a line. The generator reads the first word only, so what was wrong may
// stand at the end of its line for the person.
import { wrongClipsText } from '@shifa/contracts';

/** The browser needs the address a moment after the press. */
const KEEP_MS = 60_000;

export interface WrongClip {
  key: string;
  text: string;
  why: string | null;
}

export const wrongListText = (clips: readonly WrongClip[]): string =>
  wrongClipsText(
    clips.map(({ key, text, why }) => ({ key, text: why === null ? text : `${text}\t${why}` })),
  );

export function saveWrongList(version: string, clips: readonly WrongClip[]): void {
  const url = URL.createObjectURL(
    new Blob([wrongListText(clips)], { type: 'text/plain;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `voice-${version}-wrong.txt`;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, KEEP_MS);
}
