// What a tab tells the app's other tabs (slice A-01-07 checkpoint 4), on the channel the idle limit
// shares: a sign-out, `{ type: 'signed-out', reason }`, and a change of clinic or branch,
// `{ type: 'switched' }`. A tab that hears one asks the server itself and goes by its answer, so a
// message any page of this origin could post never signs anyone out, or moves them, by itself. So does one
// that hears `{ type: 'handed' }`: the device went to a patient, or came back (B-02-10).
import type { SignInReason } from './guard.ts';

export const TAB_CHANNEL = 'shifa-session';

/** Reasons another tab may name; anything else is read as a plain sign-out. */
const REASONS = new Set<SignInReason>(['signed_out', 'idle', 'absolute']);

/** This tab: a channel hears what another channel of the same page posts. */
const HERE = crypto.randomUUID();

export interface SignedOutMessage {
  type: 'signed-out';
  reason: SignInReason;
}

export interface SwitchedMessage {
  type: 'switched';
  from: string;
}

export interface HandedMessage {
  type: 'handed';
  from: string;
}

function announce(message: SignedOutMessage | SwitchedMessage | HandedMessage): void {
  if (typeof BroadcastChannel !== 'function') return;
  const out = new BroadcastChannel(TAB_CHANNEL);
  out.postMessage(message);
  out.close();
}

/** Calls `listener` with every message of `type`; returns the unsubscribe. */
function on(type: string, listener: (data: Record<string, unknown>) => void): () => void {
  if (typeof BroadcastChannel !== 'function') return () => undefined;
  const input = new BroadcastChannel(TAB_CHANNEL);
  const onMessage = (event: MessageEvent<unknown>) => {
    const data = event.data as Record<string, unknown> | null;
    if (typeof data === 'object' && data?.['type'] === type) listener(data);
  };
  input.addEventListener('message', onMessage);
  return () => {
    input.removeEventListener('message', onMessage);
    input.close();
  };
}

/** Tells the other tabs that this one signed out. */
export function announceSignOut(reason: SignInReason): void {
  announce({ type: 'signed-out', reason });
}

/** Tells the other tabs that the session they share is in another clinic or branch now. */
export function announceSwitch(): void {
  announce({ type: 'switched', from: HERE });
}

/** Tells the other tabs that the device went to a patient, or is back with its member. */
export function announceHanded(): void {
  announce({ type: 'handed', from: HERE });
}

/** Calls `listener` with the (checked) reason of another tab's sign-out; returns the unsubscribe. */
export function onOtherTabSignOut(listener: (reason: SignInReason) => void): () => void {
  return on('signed-out', ({ reason }) => {
    const said = typeof reason === 'string' ? reason : '';
    listener(REASONS.has(said) ? said : 'signed_out');
  });
}

/** Calls `listener` when another tab changed the clinic or the branch; returns the unsubscribe. */
export function onOtherTabSwitch(listener: () => void): () => void {
  return on('switched', ({ from }) => {
    if (from !== HERE) listener();
  });
}

/** Calls `listener` when the device went to a patient or came back in another tab. */
export function onOtherTabHanded(listener: () => void): () => void {
  return on('handed', ({ from }) => {
    if (from !== HERE) listener();
  });
}
