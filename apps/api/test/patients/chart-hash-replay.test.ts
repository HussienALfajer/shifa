// Spec A-05 criterion 28 (slice A-05-08): with the keyed replay hash, a registration replayed with
// the same id and body still answers the stored chart (201, the same file number), another body
// under that id still answers 409 `patient_id_taken`, and what the database holds is the HMAC under
// the server's chart key, not the unkeyed SHA-256 of the body.
import { createHash } from 'node:crypto';
import { CreatePatientRequest } from '@shifa/contracts';
import { patient } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartHashKey } from '../../src/modules/identity/index.ts';
import { requestHash } from '../../src/modules/patients/charts.ts';
import { testClock } from '../identity/support.ts';
import { TEST_SECRETS } from '../support.ts';
import { activeMember, type TeamWorld, teamWorld } from '../team/support.ts';
import { type ChartBody, chartInput, codeOf, register } from './support.ts';

const clock = testClock();
let world: TeamWorld;
let reception: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_84);
  const clinic = await world.clinic();
  reception = (
    await activeMember(world, clinic, [{ role: 'receptionist', branchId: clinic.branchId }])
  ).cookie;
});

afterAll(async () => {
  await world.app.app.close();
});

describe('the keyed replay hash', () => {
  it('stores the HMAC under the chart key and still answers a replay', async () => {
    const input = chartInput(world.phone());
    const first = await register(world, reception, input);
    expect(first.statusCode, first.body).toBe(201);
    const [row] = await superuserDb(workerDatabaseName())
      .select({ hash: patient.createHash })
      .from(patient)
      .where(eq(patient.id, input.id));
    const parsed = CreatePatientRequest.parse(input);
    const key = chartHashKey(TEST_SECRETS.hmacKey);
    expect(row?.hash).toBe(requestHash(key, parsed));
    const unkeyed = createHash('sha256')
      .update(
        JSON.stringify(
          Object.keys(parsed)
            .sort()
            .filter((k) => parsed[k as keyof typeof parsed] !== undefined)
            .map((k) => [k, parsed[k as keyof typeof parsed]]),
        ),
      )
      .digest('hex');
    expect(row?.hash).not.toBe(unkeyed);

    const again = await register(world, reception, input);
    expect(again.statusCode, again.body).toBe(201);
    expect(again.json<ChartBody>().fileNumber).toBe(first.json<ChartBody>().fileNumber);
    const changed = await register(world, reception, { ...input, givenName: 'سلوى' });
    expect(changed.statusCode).toBe(409);
    expect(codeOf(changed)).toBe('patient_id_taken');
  });
});
