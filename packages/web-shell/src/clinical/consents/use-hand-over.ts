// «سلّم الجهاز للمريض» (slice B-02-10; spec B-02c criterion 6): only when nothing on the device is
// unsent, for until the member is back nothing of the clinic is taken from it. Then the server locks the
// session, and the page of the patient is all this browser shows.
import type { ConsentsKey } from '@shifa/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { wouldLose } from '../../branch-change/unsaved.ts';
import { otherTabHolds } from '../../branch-change/unsaved-tabs.ts';
import { useShell } from '../../providers.tsx';
import { useCommandId } from '../../public-page/data.ts';
import { type ClinicalResult, clinicalResult } from '../data.ts';
import { useDevice } from '../device/provider.tsx';
import { useUploads } from '../files/uploads.tsx';
import type { Consent } from './data.ts';
import { expectHanded, lockHere } from './lock.ts';

/** How long what waits may take to be sent before the device is not handed over. */
const SEND_MS = 8000;

export type HandOver =
  | { readonly kind: 'handed' }
  /** Something here has not reached the server: which, in words. */
  | { readonly kind: 'waits'; readonly what: readonly ConsentsKey[] }
  | Exclude<ClinicalResult<unknown>, { kind: 'ok' }>;

export function useHandOver() {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const session = useSignedIn();
  const { device } = useDevice();
  const { queue } = useUploads();
  const kept = useRef({ device, queue });
  kept.current = { device, queue };
  const command = useCommandId();
  const [busy, setBusy] = useState(false);

  /** What the lock would keep from the server. */
  const unsent = async (): Promise<ConsentsKey[]> => {
    const what: ConsentsKey[] = [];
    if (await wouldLose({ clinic: false })) what.push('waitsPage');
    if ((await kept.current.device?.sendAll(SEND_MS)) === false) what.push('waitsClinical');
    const files = kept.current.queue?.view().files.some((f) => f.state !== 'done') === true;
    if (files && !what.includes('waitsClinical')) what.push('waitsClinical');
    if (session?.tenantId) {
      const { pendingOf } = await import('../../offline/lifetime.ts');
      const { userId, tenantId, branchId } = session;
      if ((await pendingOf(userId, tenantId, branchId ?? null)) > 0) what.push('waitsDesk');
    }
    if (await otherTabHolds()) what.push('waitsTab');
    return what;
  };

  const unsentNow = () => unsent().catch((): ConsentsKey[] => ['waitsUnknown']);

  const send = async (
    { id, version }: Pick<Consent, 'id' | 'version'>,
    isChecked: boolean,
  ): Promise<HandOver> => {
    const what = isChecked ? [] : await unsentNow();
    if (what.length > 0) return { kind: 'waits', what };
    const commandId = command.of([id, version]);
    expectHanded(session ?? null);
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/consents/{id}/hand-over', {
        params: { path: { id } },
        body: { commandId, expectVersion: version },
      }),
    );
    // 423: the answer was lost, and this press found the device handed over already.
    const isLocked = result.kind === 'refused' && result.code === 'with_patient';
    if (result.kind === 'ok' || isLocked) {
      command.settled();
      await lockHere(queryClient);
      return { kind: 'handed' };
    }
    if (result.kind === 'refused') {
      command.settled();
      expectHanded(null);
    }
    return result;
  };
  return {
    busy,
    /** What would keep the device from being handed over; null: nothing. */
    waits: async (): Promise<Extract<HandOver, { kind: 'waits' }> | null> => {
      setBusy(true);
      const what = await unsentNow();
      setBusy(false);
      return what.length === 0 ? null : { kind: 'waits', what };
    },
    /** `isChecked`: `waits` said so a moment ago, over this question. */
    handOver: async (
      consent: Pick<Consent, 'id' | 'version'>,
      { isChecked = false } = {},
    ): Promise<HandOver> => {
      setBusy(true);
      try {
        return await send(consent, isChecked);
      } finally {
        setBusy(false);
      }
    },
  };
}
