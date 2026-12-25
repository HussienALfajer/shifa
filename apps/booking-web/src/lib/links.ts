// The way into a booking and back (slice A-11a-05): the doctor, the branch and what was chosen, and
// nothing of a person, because a link is kept, shared and logged.
export interface BookLink {
  doctor: string;
  branch?: string | null | undefined;
  type?: string | undefined;
  /** A time. */
  at?: string | undefined;
  /** A number of a queue shift. */
  queue?: { date: string; shiftId: string } | undefined;
}

export function bookHref({ doctor, branch, type, at, queue }: BookLink): string {
  const query = new URLSearchParams();
  if (branch) query.set('branch', branch);
  if (type !== undefined) query.set('type', type);
  if (at !== undefined) query.set('at', at);
  if (queue !== undefined) query.set('queue', `${queue.date}.${queue.shiftId}`);
  const text = query.toString();
  return `/${doctor}/book${text === '' ? '' : `?${text}`}`;
}

const STAMP = /^\d{4}-\d{2}-\d{2}T[\d:.]{5,12}Z$/;
const QUEUE = /^(\d{4}-\d{2}-\d{2})\.(\d{2}:\d{2})$/;

/** What a link chose; anything it does not say well is left out. */
export function readBookLink(search: string): Pick<BookLink, 'type' | 'at' | 'queue'> {
  const query = new URLSearchParams(search);
  const at = query.get('at') ?? '';
  const [, date, shiftId] = QUEUE.exec(query.get('queue') ?? '') ?? [];
  return {
    type: query.get('type') ?? undefined,
    at: STAMP.test(at) ? at : undefined,
    queue: date !== undefined && shiftId !== undefined ? { date, shiftId } : undefined,
  };
}

const IN_APP = /FBAN|FBAV|FB_IAB|Instagram/i;

/** A browser inside another app: WhatsApp does not come back to it (criterion 35). */
export const isInApp = (agent: string): boolean => IN_APP.test(agent);

/** Opens the page in the phone's own browser, where the phone knows a way. */
export function browserLink(url: string, agent: string): string {
  const { host, pathname, search, protocol } = new URL(url);
  const scheme = protocol.replace(':', '');
  if (/Android/i.test(agent)) {
    return `intent://${host}${pathname}${search}#Intent;scheme=${scheme};action=android.intent.action.VIEW;end`;
  }
  return /iPhone|iPad|iPod/i.test(agent) ? `x-safari-${url}` : url;
}
