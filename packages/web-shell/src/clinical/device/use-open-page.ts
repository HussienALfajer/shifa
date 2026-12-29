// An open page's words on the device, in React (slices A-07-16 and A-08-08): kept while the page is
// open, given back when it opens again.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ClinicalDevice } from './device.ts';
import type { OpenNote, OpenPrescription, OpenTeeth } from './open-page.ts';
import { useDevice } from './provider.tsx';

export interface KeptOnDevice {
  /** What is typed goes to the device by itself, until the server has it. */
  keeps: boolean;
  /** The last edit it holds (ms); null while nothing is kept. */
  at: () => number | null;
  /** Writes what is typed now; false when it is not on the device. */
  persist: () => Promise<boolean>;
  /** Closing the browser now loses nothing, but for the last moment. */
  safe: () => boolean;
  /** Deletes it from the device, and keeps nothing more of it from this page. */
  discard: () => Promise<void>;
}

const still = () => () => undefined;

/** `open` is the same function while the same thing is written; null: nothing is written here. */
export function useOpenPage(
  open: (device: ClinicalDevice) => OpenNote | OpenPrescription | OpenTeeth | null,
): KeptOnDevice {
  const { device } = useDevice();
  const [page, setPage] = useState<OpenNote | OpenPrescription | OpenTeeth | null>(null);
  useEffect(() => {
    if (device === null) return;
    const opened = open(device);
    if (opened === null) return;
    setPage(opened);
    return () => {
      setPage(null);
      void device.leave(opened);
    };
  }, [device, open]);
  const keeps = useSyncExternalStore(page?.subscribe ?? still, page?.keeps ?? (() => false));
  return useMemo(
    () => ({
      keeps,
      at: () => (page?.keeps() === true ? page.at : null),
      persist: async () => (await page?.persist()) === true,
      safe: () => page !== null && (page.keeps() || page.kept() === null),
      discard: async () => page?.discard(),
    }),
    [page, keeps],
  );
}
