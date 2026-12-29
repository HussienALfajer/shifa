// A tooth's number typed as two digits (B-01a criterion 8).
import { isTooth } from '@shifa/dental-chart';
import { useEffect, useRef, useState } from 'react';

/** The digit of a key, on a keyboard that writes ٣ or ۳ as well as 3. */
export function digitOf(key: string): string | null {
  if (key.length !== 1) return null;
  const code = key.charCodeAt(0);
  const from = [0x30, 0x660, 0x6f0].find((zero) => code >= zero && code < zero + 10);
  return from === undefined ? null : String(code - from);
}

/** How long the first digit waits for the second. */
export const WAIT_MS = 1500;

/** Gives the numbers that are a tooth's; whether it stands in this mouth is the caller's to know.
 * Back come the first digit while it waits, and what takes the keys. Two digits can come before the page is
 * drawn again, so the first is kept beside the state. */
export function useTyped(
  onNumber: (n: number) => void,
): readonly [string, (key: string) => boolean] {
  const [typed, setTyped] = useState('');
  const first = useRef('');
  useEffect(() => {
    if (typed === '') return undefined;
    const clock = setTimeout(() => {
      first.current = '';
      setTyped('');
    }, WAIT_MS);
    return () => {
      clearTimeout(clock);
    };
  }, [typed]);
  const press = (key: string): boolean => {
    const digit = digitOf(key);
    if (digit === null) return false;
    const before = first.current;
    // 9 and 0 begin no tooth's number: they do not wait, or the next two digits would be read askew.
    first.current = before === '' && digit >= '1' && digit <= '8' ? digit : '';
    setTyped(first.current);
    const n = Number(before + digit);
    if (before !== '' && isTooth(n)) onNumber(n);
    return true;
  };
  return [typed, press];
}
