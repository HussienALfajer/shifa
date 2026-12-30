// The open tab of a list that scrolls sideways on a phone.
import { useEffect, useRef } from 'react';

/** On a phone the tabs scroll sideways: the open one is brought into view. */
export function useTabInView(index: number) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const open = place.current?.querySelectorAll('[role="tab"]').item(index);
    const list = open?.closest('[role="tablist"]');
    if (!open || !list) return;
    const [seen, room] = [open.getBoundingClientRect(), list.getBoundingClientRect()];
    if (seen.left < room.left) list.scrollLeft += seen.left - room.left;
    else if (seen.right > room.right) list.scrollLeft += seen.right - room.right;
  }, [index]);
  return place;
}
