// The files screens on a page of their own (slice A-07-14): «الملفات» as the chart shows it, over a fake
// API whose files are taken in chunks; how a person chooses a file.
import type { SessionView } from '@shifa/contracts';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { FilesPanel } from '../src/clinical/files/files-panel.tsx';
import { UploadTray } from '../src/clinical/files/tray.tsx';
import { must } from './a03-support.ts';
import { TENANT, ZONE } from './a04-support.ts';
import { a05dApi } from './a05d-support.ts';
import {
  type Attachment,
  type Context,
  context,
  type FileServer,
  fileServer,
  PATIENT,
} from './a07-files-support.ts';
import { a07Session, VISIT_PAGE } from './a07-visit-support.ts';
import { flush, type Rendered, renderShell } from './render.tsx';
import { type FakeApi, json } from './support.ts';

/** happy-dom lays nothing out: every card is near the screen at once. */
class EverythingIsNear {
  readonly #seen: IntersectionObserverCallback;
  constructor(seen: IntersectionObserverCallback) {
    this.#seen = seen;
  }
  observe(target: Element) {
    this.#seen(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
  disconnect() {
    // Nothing is kept.
  }
}
Object.assign(globalThis, { IntersectionObserver: EverythingIsNear });

export const LIST_API = `/api/clinical/patients/${PATIENT.id}/attachments`;
export const CONTEXT_API = `/api/clinical/patients/${PATIENT.id}/attach-context`;
export const fileApi = (id: string, what = '') => `/api/clinical/attachments/${id}${what}`;

export type FilesRole = 'doctor' | 'reception' | 'owner';

export function filesSession(role: FilesRole): SessionView {
  const base = a07Session('doctor');
  const upload = 'clinical.attachments.upload';
  if (role === 'doctor') return { ...base, permissions: [...base.permissions, upload] };
  return {
    ...base,
    roles: [
      { role: role === 'owner' ? 'owner' : 'receptionist', tenantId: TENANT, branchId: null },
    ],
    permissions:
      role === 'owner'
        ? ['patients.view', 'clinical.notes.view', 'clinical.setup.manage', upload]
        : ['patients.view', upload],
  };
}

export interface FilesBench {
  api: FakeApi;
  server: FileServer;
  /** The chart's files, hidden ones too: the list answers from here. */
  files: Attachment[];
  context: Context;
}

/** The chart's files behind the fake API; `files` may change while the page is open. */
export function filesBench(role: FilesRole = 'doctor', files: Attachment[] = []): FilesBench {
  const api = a05dApi('doctor');
  api.session = filesSession(role);
  const bench: FilesBench = { api, server: fileServer(), files, context: context() };
  const owner = role === 'owner';
  api.answers[LIST_API] = (_body, url) => {
    const hidden = url.searchParams.get('includeHidden') === 'true';
    return json(200, {
      items: bench.files.filter((f) => hidden || f.hidden === null),
      hiddenCount: owner ? bench.files.filter((f) => f.hidden !== null).length : null,
      allowed: ['attach', ...(owner ? ['view_hidden'] : [])],
    });
  };
  api.answers[CONTEXT_API] = () => json(200, bench.context);
  api.answers[`/api/files/content/token`] = () =>
    new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
      headers: { 'content-type': 'image/jpeg' },
    });
  const { fetch } = api;
  api.fetch = async (request) => (await bench.server.answer(request)) ?? fetch(request);
  return bench;
}

/** The answers of one file's own routes. */
export function fileAnswers({ api }: FilesBench, id: string) {
  api.answers[fileApi(id, '/link')] = () =>
    json(200, { url: '/api/files/content/token', expiresAt: '2099-01-01T00:00:00.000Z' });
  api.answers[fileApi(id, '/thumbnail')] = () =>
    new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
      headers: { 'content-type': 'image/jpeg' },
    });
}

let current: Rendered | undefined;

export async function openFiles(bench: FilesBench): Promise<void> {
  onlineManager.setOnline(true);
  for (const file of bench.files) fileAnswers(bench, file.id);
  current = await renderShell('clinic', bench.api, VISIT_PAGE, {
    visit: () => (
      <main>
        {/* In the frame's top bar on a real page. */}
        <UploadTray />
        <FilesPanel patientId={PATIENT.id} name={PATIENT.displayName} zone={ZONE} />
      </main>
    ),
  });
  await flush(150);
}

export async function closeFiles(): Promise<void> {
  await current?.unmount();
  current = undefined;
  onlineManager.setOnline(true);
}

/** Chooses `files` in the field behind «اختيار ملف». */
export async function choose(root: ParentNode, files: File[]): Promise<void> {
  const input = must(
    root.querySelector<HTMLInputElement>('input[type="file"][aria-label="اختيار ملف"]'),
    'file field',
  );
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await Promise.resolve();
  });
  await flush(60);
}

/** Waits for what a promise chain of unknown length ends in. */
export async function until(met: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 100; i += 1) {
    if (met()) return;
    await flush(20);
  }
  throw new Error(`never: ${what}`);
}
