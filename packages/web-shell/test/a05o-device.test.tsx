// Slice A-05-13 part 1 (spec A-05 criterion 27; OD-180, OD-181; contract row "The reception device
// (first run)"): reception writes from a registered device. On «الدور اليوم» a member with
// `queue.manage` and no device kept on this browser gets «تسجيل هذا الجهاز» (a label offered, ≤ 40
// characters); the device id (no patient data) is kept per clinic in localStorage. A kept device
// is bound to each new session silently; another member's device (403 `device_mismatch`) is
// dropped and asked again; a label another device holds is said under the field; a write
// refused 403 `device_required` opens the dialog.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deviceKey } from '../src/offline/device.ts';
import { TENANT } from './a04-support.ts';
import {
  type BoardBench,
  boardApi,
  buttonNamed,
  cardOf,
  closeBoard,
  dialog,
  noDialog,
  openBoard,
} from './a05-board-bench.tsx';
import { Q_SAMER, SAMER } from './a05-board-support.ts';
import { DEVICE } from './a05o-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, json, SESSION } from './support.ts';

const DEVICES = '/api/devices';

beforeEach(() => {
  localStorage.clear();
});

afterEach(async () => {
  await closeBoard();
  localStorage.clear();
  vi.restoreAllMocks();
});

function unregistered(): BoardBench {
  const bench = boardApi('reception', undefined, { device: null });
  bench.api.answers[DEVICES] = (body) => {
    const { label } = body as { label: string };
    return json(201, { deviceId: DEVICE, label });
  };
  return bench;
}

const kept = () =>
  JSON.parse(
    localStorage.getItem(deviceKey({ tenantId: TENANT, userId: SESSION.userId })) ?? 'null',
  ) as unknown;
const labelInput = () => {
  const input = dialog().querySelector<HTMLInputElement>('input');
  if (!input) throw new Error('label input');
  return input;
};

describe('the first run on a reception device', () => {
  it('asks «تسجيل هذا الجهاز» with a label offered, then keeps the device', async () => {
    const bench = unregistered();
    await openBoard(bench);
    expect(dialog().textContent).toContain('تسجيل هذا الجهاز');
    expect(labelInput().value.length).toBeGreaterThan(0);
    expect(labelInput().maxLength).toBe(40);
    await type(labelInput(), 'استقبال-2');
    await click(buttonNamed(dialog(), 'تسجيل الجهاز'));
    await flush(80);
    expect(bench.api.bodies[DEVICES]).toEqual([{ label: 'استقبال-2' }]);
    expect(kept()).toEqual({ deviceId: DEVICE, label: 'استقبال-2' });
    expect(noDialog()).toBe(true);
  });

  it('says a label another device of the clinic holds under the field', async () => {
    const bench = unregistered();
    bench.api.answers[DEVICES] = () => errorAnswer(409, 'label_taken');
    await openBoard(bench);
    await click(buttonNamed(dialog(), 'تسجيل الجهاز'));
    await flush(80);
    expect(dialog().textContent).toContain('يحمل جهاز آخر في العيادة هذا الاسم');
    expect(kept()).toBeNull();
  });

  it('is never asked of the accountant (read only)', async () => {
    const bench = boardApi('accountant', undefined, { device: null });
    await openBoard(bench);
    expect(noDialog()).toBe(true);
    expect(bench.api.calls).not.toContain(`POST ${DEVICES}`);
  });
});

describe('a device kept on this browser', () => {
  it('is bound to the session silently, with its id and label', async () => {
    const bench = boardApi('reception', undefined, {
      device: { deviceId: DEVICE, label: 'استقبال-1' },
    });
    await openBoard(bench);
    expect(bench.api.bodies[DEVICES]).toEqual([{ deviceId: DEVICE, label: 'استقبال-1' }]);
    expect(noDialog()).toBe(true);
  });

  it('of another member (403 device_mismatch) is dropped and asked again', async () => {
    const bench = boardApi('reception', undefined, {
      device: { deviceId: DEVICE, label: 'استقبال-1' },
    });
    bench.api.answers[DEVICES] = (body) =>
      (body as { deviceId?: string }).deviceId
        ? errorAnswer(403, 'device_mismatch')
        : json(201, { deviceId: DEVICE, label: 'استقبال-3' });
    await openBoard(bench);
    expect(kept()).toBeNull();
    expect(dialog().textContent).toContain('سُجّل هذا الجهاز لعضو آخر');
  });
});

describe('a write without a device', () => {
  it('refused 403 device_required opens the dialog', async () => {
    const bench = boardApi('reception', undefined, {
      device: { deviceId: DEVICE, label: 'استقبال-1' },
    });
    await openBoard(bench);
    bench.api.answers[`/api/queue/${Q_SAMER}/next`] = () => errorAnswer(403, 'device_required');
    await click(buttonNamed(cardOf(SAMER.name), 'التالي: 13'));
    await flush(80);
    expect(dialog().textContent).toContain('تسجيل هذا الجهاز');
  });
});
