'use client';
// What an open page does by itself (slice A-11a-03): it counts one visit (spec A-11a criterion 61: a
// number, nothing of the visitor), and says so when the connection is lost, because the times it
// shows then grow old.
import { type ReactNode, useEffect, useSyncExternalStore } from 'react';

const subscribe = (changed: () => void) => {
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
};

let counted = false;

export function PageLife({ address, children }: { address: string; children: ReactNode }) {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  useEffect(() => {
    if (counted) return;
    counted = true;
    fetch(`/api/public/clinics/${address}/visits`, { method: 'POST', keepalive: true }).catch(
      () => undefined,
    );
  }, [address]);
  return online ? null : children;
}
