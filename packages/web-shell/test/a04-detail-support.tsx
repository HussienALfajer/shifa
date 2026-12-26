// Part 3's test bench (slice A-04-07): the detail Drawer on a host page as the calendar, the list
// to move and the chart card open it; «مواعيد تحتاج نقلاً» and the chart page on their routes with
// the A-04 answers beside the A-03 ones. Synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import { onlineManager } from '@tanstack/react-query';
import { useState } from 'react';
import { AppointmentDrawer } from '../src/appointments/detail/detail-drawer.tsx';
import { ID, patientsApi } from './a03-support.ts';
import { bookApi } from './a04-book-support.tsx';
import { type A04Role, a04Session, BRANCH, detail, slotCard } from './a04-support.ts';
import { needsMoving, patientCard, patientHistory } from './a04-views.ts';
import { flush, type Rendered, renderShell } from './render.tsx';
import { type FakeApi, json } from './support.ts';

export const SHOWN = slotCard(1, '10:15');
export const DETAIL = `/api/appointments/${SHOWN.id}`;

export interface DetailBench {
  api: FakeApi;
  detail: { answer: () => Response | Promise<Response> };
  closed: number;
}

export function detailApi(
  role: A04Role = 'reception',
  shown: Schemas['AppointmentDetail'] = detail(SHOWN),
): DetailBench {
  const { api } = bookApi(role);
  const bench: DetailBench = { api, detail: { answer: () => json(200, shown) }, closed: 0 };
  api.answers[DETAIL] = () => bench.detail.answer();
  return bench;
}

let current: Rendered | undefined;

export async function closePage(): Promise<void> {
  await current?.unmount();
  current = undefined;
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
}

export const routerOf = () => {
  if (!current) throw new Error('no page');
  return current.router;
};

export async function openDetail(bench: DetailBench, id: string = SHOWN.id): Promise<HTMLElement> {
  onlineManager.setOnline(true);
  function Host() {
    const [open, setOpen] = useState(true);
    return (
      <main>
        {open && (
          <AppointmentDrawer
            branchId={BRANCH}
            id={id}
            onClose={() => {
              bench.closed += 1;
              setOpen(false);
            }}
          />
        )}
      </main>
    );
  }
  current = await renderShell('clinic', bench.api, '/', { home: Host });
  await flush(150);
  return drawer();
}

export function drawer(): HTMLElement {
  const found = document.querySelector<HTMLElement>('[data-testid="appointment-detail"]');
  if (!found) throw new Error('no appointment detail');
  return found;
}

/** «مواعيد تحتاج نقلاً» with its answers; the count for the menu. */
export function movingApi(role: A04Role = 'reception', count = 3): FakeApi {
  const { api } = bookApi(role);
  api.answers['/api/scheduling/needs-moving'] = () => json(200, needsMoving());
  api.answers['/api/scheduling/needs-moving/count'] = () => json(200, { count });
  return api;
}

export async function openPage(api: FakeApi, path: string): Promise<HTMLElement> {
  onlineManager.setOnline(true);
  current = await renderShell('clinic', api, path);
  await flush(150);
  return document.body;
}

/** The A-03 chart (`ID(43)`) with its «المواعيد» card for a member who reads appointments. */
export function chartApi(
  role: 'receptionist' | 'doctor' | 'accountant' = 'receptionist',
  card: Schemas['PatientAppointmentsCard'] = patientCard(),
): FakeApi {
  const api = patientsApi(role);
  const session = a04Session(role === 'receptionist' ? 'reception' : role);
  api.session = { ...session, tenantId: api.session?.tenantId ?? session.tenantId };
  api.answers[`/api/patients/${ID(43)}/appointments`] = () => json(200, card);
  api.answers[`/api/patients/${ID(43)}/appointments/history`] = () =>
    json(200, patientHistory(1, 30));
  const book = bookApi(role === 'receptionist' ? 'reception' : role).api.answers;
  for (const [path, answer] of Object.entries(book)) api.answers[path] ??= answer;
  return api;
}
