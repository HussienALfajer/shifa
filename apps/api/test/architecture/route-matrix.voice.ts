// Rows and samples of the route matrix for the voice packs (spec A-10; slice A-10-02), kept beside
// route-matrix.rows.ts, which spreads them in. The matrix's database holds no pack: whoever passes
// reaches 404, or 409 `no_pack` where a play list is asked for.
import { randomUUID } from 'node:crypto';
import { readDoctor } from './route-matrix.appointments.ts';
import type { Expected, Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

const everyone = (status: Expected): MatrixRow => ({
  anonymous: status,
  owner: status,
  doctor: status,
  receptionist: status,
  assistant: status,
  accountant: status,
  platform_admin: status,
});
/** @PlatformAdmin(): super admins only. */
const superAdmin: MatrixRow = { ...everyone(403), anonymous: 401, platform_admin: 200 };
const superAdminMissing: MatrixRow = { ...superAdmin, platform_admin: 404 };

const PACKS = '/platform/voice-packs';
const pack = (rest: string) => `${PACKS}/${randomUUID()}/${rest}`;
const HASH = 'a'.repeat(64);
const EXPECTED = { expectedUpdatedAt: '2026-12-24T08:00:00.000Z' };

export const VOICE_ROWS: Matrix = {
  'GET /platform/voice-packs': superAdmin,
  'POST /platform/voice-packs/uploads': superAdmin,
  'PUT /platform/voice-packs/uploads/:uploadId/chunks/:offset': superAdminMissing,
  'POST /platform/voice-packs/uploads/:uploadId/commit': superAdminMissing,
  'GET /platform/voice-packs/:id/clips': superAdminMissing,
  'GET /platform/voice-packs/:id/clips/:key/audio': superAdminMissing,
  'PUT /platform/voice-packs/:id/clips/:key/mark': superAdminMissing,
  'POST /platform/voice-packs/:id/publish': superAdminMissing,
  'POST /platform/voice-packs/:id/restore': superAdminMissing,
  // The product's own recordings: public.
  'GET /voice/clips/:sha256': everyone(404),
  // A screen's token, never a person's session.
  'GET /screen/voice/clips': everyone(401),
  // `queue.view`: every clinic role, as for `GET /queue/today`.
  'GET /queue/voice/clips': { ...everyone(409), anonymous: 401, platform_admin: 403 },
};

export const VOICE_SAMPLES: Readonly<Record<string, Sample>> = {
  'POST /platform/voice-packs/uploads': () => ({ body: { size: 10, sha256: HASH } }),
  'PUT /platform/voice-packs/uploads/:uploadId/chunks/:offset': () => ({
    url: `${PACKS}/uploads/${randomUUID()}/chunks/0`,
    body: Buffer.from('chunk'),
    contentType: 'application/octet-stream',
  }),
  'POST /platform/voice-packs/uploads/:uploadId/commit': () => ({
    url: `${PACKS}/uploads/${randomUUID()}/commit`,
  }),
  'GET /platform/voice-packs/:id/clips': () => ({ url: pack('clips') }),
  'GET /platform/voice-packs/:id/clips/:key/audio': () => ({ url: pack('clips/look/audio') }),
  'PUT /platform/voice-packs/:id/clips/:key/mark': () => ({
    url: pack('clips/look/mark'),
    body: { verdict: 'right', sha256: HASH, playedToEnd: true, reviewer: 'مستمع تجريبي' },
  }),
  'POST /platform/voice-packs/:id/publish': () => ({ url: pack('publish'), body: EXPECTED }),
  'POST /platform/voice-packs/:id/restore': () => ({ url: pack('restore'), body: EXPECTED }),
  'GET /voice/clips/:sha256': () => ({ url: `/voice/clips/${HASH}` }),
  'GET /queue/voice/clips': async (ctx) => ({
    url: `/queue/voice/clips?branchId=${(await readDoctor(ctx)).branchId}`,
  }),
};
