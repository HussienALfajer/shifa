// The booking Drawer's test bench (slice A-04-07 part 2): the shell rendered with a host page that
// opens `BookAppointment` as the calendar, the chart card and the detail do, the fake answers of
// every route the form reads, and the controls a person uses (Select, SlotPicker, Switch).
import type { Schemas } from '@shifa/api-client-ts';
import { onlineManager } from '@tanstack/react-query';
import { useState } from 'react';
import {
  BookAppointment,
  type BookAppointmentProps,
} from '../src/appointments/book/book-appointment.tsx';
import { control, must } from './a03-support.ts';
import {
  type A04Role,
  a04Session,
  BRANCH,
  DOCTORS,
  freeTime,
  PATIENT,
  ROOMS,
  slotCard,
  TYPES,
} from './a04-support.ts';
import { patientCard } from './a04-views.ts';
import { click, flush, type Rendered, renderShell } from './render.tsx';
import { type FakeApi, fakeApi, json } from './support.ts';

export const CREATE = '/api/appointments';

export interface BookBench {
  api: FakeApi;
  /** What GET /scheduling/free-time answers next (the doctor and date asked come from the test). */
  free: { answer: () => Response };
  closed: number;
  rescheduled: Schemas['AppointmentDetail'][];
}

export function bookApi(role: A04Role = 'reception', extra: string[] = []): BookBench {
  const api = fakeApi(a04Session(role, extra));
  const bench: BookBench = {
    api,
    free: { answer: () => json(200, freeTime()) },
    closed: 0,
    rescheduled: [],
  };
  api.answers['/api/scheduling/doctors'] = () => json(200, DOCTORS);
  api.answers['/api/scheduling/appointment-types'] = () => json(200, TYPES);
  api.answers['/api/scheduling/rooms'] = () => json(200, ROOMS);
  api.answers['/api/scheduling/free-time'] = () => bench.free.answer();
  api.answers[`/api/patients/${PATIENT.id}/appointments`] = () =>
    json(200, patientCard({ upcoming: [] }));
  api.answers['/api/patients/search'] = () =>
    json(200, { results: [], truncated: false, limitedToMyPatients: false });
  api.answers[CREATE] = () => json(201, slotCard(1, '10:30'));
  return bench;
}

let current: Rendered | undefined;

export async function closeBook(): Promise<void> {
  await current?.unmount();
  current = undefined;
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
}

/** Opens the Drawer from a host page with these props (patient and defaults as the callers do). */
export async function openBook(
  bench: BookBench,
  props: Partial<Omit<BookAppointmentProps, 'onClose'>> = {},
): Promise<HTMLElement> {
  onlineManager.setOnline(true);
  function Host() {
    const [open, setOpen] = useState(true);
    return (
      <main>
        {open && (
          <BookAppointment
            branchId={BRANCH}
            defaults={{ doctorId: DOCTORS.doctors[0]?.memberId, date: '2026-12-03' }}
            patient={PATIENT}
            {...props}
            onRescheduled={(d) => {
              bench.rescheduled.push(d);
            }}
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
  // Until the times are drawn (or a few hundred ms for a read that never answers).
  for (let i = 0; i < 20; i += 1) {
    await flush(30);
    const asked = bench.api.requested.some((u) => u.includes('/scheduling/free-time'));
    if (asked && !document.querySelector('[data-testid="book-form"] [aria-busy="true"]')) break;
  }
  await flush(30);
  return book();
}

export function book(): HTMLElement {
  return must(document.querySelector<HTMLElement>('[data-testid="book-form"]'), 'book form');
}

export const textOf = (root: ParentNode) => (root as HTMLElement).textContent;

export function radioNamed(root: ParentNode, name: string): HTMLElement {
  // A Radio's word is in its label, around or beside the `role=radio` element.
  const found = [...root.querySelectorAll<HTMLElement>('[role=radio]')].find((r) =>
    [r.getAttribute('aria-label'), r.textContent, r.closest('label')?.textContent].some(
      (t) => t?.includes(name) === true,
    ),
  );
  return must(found, `radio ${name}`);
}

export async function pickTime(root: HTMLElement, time: string): Promise<void> {
  await click(radioNamed(root, time));
  await flush(20);
}

export async function chooseOption(root: HTMLElement, label: string, option: string) {
  await click(control<HTMLElement>(root, label));
  await flush(30);
  const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
    o.textContent.trim().startsWith(option),
  );
  await click(must(found, option));
  await flush(60);
}

export function buttonIn(root: ParentNode, name: string): HTMLButtonElement {
  const found = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent.trim() === name || b.getAttribute('aria-label') === name,
  );
  return must(found, `button ${name}`);
}

/** The last free-time request's query (ids and dates only). */
export function lastFreeTimeQuery(api: FakeApi): string {
  return api.requested.filter((c) => c.includes('/scheduling/free-time')).at(-1) ?? '';
}
