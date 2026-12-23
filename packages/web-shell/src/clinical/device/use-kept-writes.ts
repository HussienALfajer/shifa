// The vitals and diagnoses of one visit that wait on the device (slice A-07-16), and whether more
// can be kept there now.
import { useMemo } from 'react';
import type { ClinicalDevice } from './device.ts';
import { useDevice } from './provider.tsx';
import type { KeptDiagnosis, KeptVitals } from './store.ts';

export interface KeptWrites {
  /** Null while nothing can be kept on this device. */
  device: ClinicalDevice | null;
  vitals: readonly KeptVitals[];
  diagnoses: readonly KeptDiagnosis[];
}

export function useKeptWrites(visitId: string): KeptWrites {
  const { device, view } = useDevice();
  return useMemo(() => {
    const here = view.writes.filter((row) => row.visitId === visitId);
    return {
      device: view.ready ? device : null,
      vitals: here.filter((row) => row.kind === 'vitals'),
      diagnoses: here.filter((row) => row.kind === 'diagnosis'),
    };
  }, [device, view, visitId]);
}
