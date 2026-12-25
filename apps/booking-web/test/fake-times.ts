// The free times of the stand-in API (slice A-11a-05): two days of times or one of numbers.
import type { PublicFreeTime } from '@shifa/contracts';
import { at, dateOf, TIMES, type World, ZONE } from './fake-patient.ts';

const inDays = (n: number) => dateOf(new Date(Date.now() + n * 86_400_000));

export function freeTime(world: World): PublicFreeTime {
  const days = [0, 1, 2, 3, 4, 5, 6].map((n) => {
    const date = inDays(n);
    const free = !world.noTimes;
    return {
      date,
      times: free && !world.queue && (n === 1 || n === 3) ? TIMES.map((t) => at(n, t)) : [],
      queues:
        free && world.queue && n === 1
          ? [
              {
                date,
                shiftId: '09:00',
                now: null,
                nextNumber: 31,
                expectedAt: at(1, '11:50'),
                openUntil: at(1, '13:00'),
                full: null,
              },
            ]
          : [],
      closed: n === 5,
    };
  });
  const until = inDays(30);
  return {
    timeZone: ZONE,
    days,
    nearest: world.noTimes
      ? { kind: 'none', searchedUntil: until }
      : { kind: 'slot', startsAt: at(1, '09:15') },
    searchedUntil: until,
    needsApproval: world.needsApproval,
  };
}
