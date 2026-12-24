// The device's allergy check in React (slice A-08-08): loaded while the draft is written, for its
// code may be asked for without a connection, and used only while there is none.
import { useEffect, useMemo, useState } from 'react';
import type { Alert } from '../alerts.tsx';
import type { DeviceCheck, deviceCheck } from './device-check.ts';
import type { DraftView } from './draft-saver.ts';

/**
 * The draft with the device's word for each line the server has not answered for, and the check
 * itself for a drug not added yet; null, and the draft as it is, while there is a connection.
 */
export function useDeviceCheck(
  view: DraftView,
  alerts: readonly Alert[],
  { writing, online }: { writing: boolean; online: boolean },
): { view: DraftView; check: DeviceCheck | null } {
  const [make, setMake] = useState<{ of: typeof deviceCheck } | null>(null);
  useEffect(() => {
    if (!writing) return;
    let left = false;
    import('./device-check.ts').then(
      (code) => {
        if (!left) setMake({ of: code.deviceCheck });
      },
      () => undefined,
    );
    return () => {
      left = true;
    };
  }, [writing]);
  const { summary } = view;
  const check = useMemo(
    () => (make === null || online || !writing ? null : make.of(alerts, summary)),
    [make, online, writing, alerts, summary],
  );
  return useMemo(() => {
    if (check === null) return { view, check };
    const checks = new Map(view.checks);
    for (const line of view.lines) if (!checks.has(line.id)) checks.set(line.id, check(line));
    return { view: { ...view, checks }, check };
  }, [view, check]);
}
