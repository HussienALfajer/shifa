// A screen kept awake while «دوري» (slice A-05-15; improvement 21 [RN-15 §8]) or the waiting-room
// screen (A-10-04, criterion 22) is open:
// a screen Wake Lock asked for on mount and again when the tab is shown (the browser drops it
// when the tab is hidden), released on leaving. Where the browser has none, or refuses (battery
// saver), nothing is said: the page works the same.
import { useEffect } from 'react';

export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    const api = navigator.wakeLock;
    let held: WakeLockSentinel | null = null;
    let gone = false;
    const ask = () => {
      if (document.visibilityState === 'hidden') return;
      api.request('screen').then(
        (sentinel) => {
          if (gone) void sentinel.release();
          else held = sentinel;
        },
        () => undefined,
      );
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') ask();
    };
    ask();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', onVisible);
      void held?.release();
    };
  }, []);
}
