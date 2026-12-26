// «معلوماتي الصحية» (spec A-11b criteria 27, 48, 49; slice A-11b-04): what the account says of a person,
// and the clinics it goes to. An adult's own answers, on their own account, are read here once their
// file is open and are theirs to change. A clinic that sees the answers gets each change as items
// marked as the patient's own; what it has when the sharing stops stays with it.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  HealthAnswer,
  HealthAnswerInput,
  PersonHealth,
  SaveHealth,
  SaveHealthSharing,
} from '@shifa/contracts';
import { auditEvent, type PatientDb, type HealthAnswer as StoredAnswer } from '@shifa/db';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { endSharing, sharingsOf, ToldByPatient } from '../clinical/index.ts';
import {
  type HealthRow,
  healthIn,
  PATIENT_DB,
  personsIn,
  writeHealth,
} from '../patient-account/index.ts';
import { linksOfChart } from '../patients/index.ts';
import { lockPeople } from './families.service.ts';
import { LinkBooks } from './link-books.ts';

/** A clinic of the person, with the chart their answers go to. */
interface TellsIn {
  clinicId: string;
  name: string;
  patientId: string | null;
  linkId: string;
  on: boolean;
  /** The adult's own account, when their file is open to this one. */
  owner: string | null;
}

const stored = (said: HealthAnswerInput | null): StoredAnswer | null =>
  said === null
    ? null
    : said.says === 'items'
      ? { says: 'items', items: said.items }
      : { says: said.says };
const shown = (said: StoredAnswer | null): HealthAnswer | null =>
  said === null ? null : { says: said.says, items: said.says === 'items' ? said.items : [] };

@Injectable()
export class HealthAnswers {
  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(LinkBooks) private readonly links: LinkBooks,
    @Inject(ToldByPatient) private readonly told: ToldByPatient,
  ) {}

  /** An adult's own answers are read by their consent, and the clinic it was given in keeps that. */
  async read(patient: PatientPrincipal, personId: string): Promise<PersonHealth> {
    const { accountId } = patient;
    const own = await this.db.withAccount(accountId, async (tx) => {
      if (!(await personsIn(tx)).some((p) => p.id === personId)) throw new NotFoundException();
      return healthIn(tx, personId);
    });
    const { clinics, unavailable } = await this.#clinicsOf(patient, personId);
    const by = clinics.find((c) => c.owner !== null);
    if (!by?.owner) return view(personId, own, { clinics, unavailable, readOnly: false });
    await this.links.run(by.clinicId, 'patient-health', (tx) =>
      tx.insert(auditEvent).values({
        tenantId: by.clinicId,
        actorId: null,
        targetId: by.patientId,
        event: 'patient.health_read',
        data: { linkId: by.linkId },
      }),
    );
    const theirs = await this.#ofHolder(by.owner);
    return view(personId, theirs, { clinics: [], unavailable, readOnly: true });
  }

  /** The same command goes on telling the clinics it had not reached. */
  async save(
    patient: PatientPrincipal,
    personId: string,
    body: SaveHealth,
    requestId: string,
  ): Promise<PersonHealth> {
    const { accountId } = patient;
    const { clinics } = await this.#writable(patient, personId);
    const { row, previous } = await this.db.withAccount(accountId, async (tx) => {
      await lockPeople(tx, accountId);
      const before = await healthIn(tx, personId);
      if (before?.commandId === body.commandId) return { row: before, previous: undefined };
      if ((before?.version ?? 0) !== body.expectVersion) throw new ApiError(409, 'stale');
      await writeHealth(
        tx,
        { accountId, personId, commandId: body.commandId, now: this.clock.now() },
        {
          allergies: stored(body.allergies),
          chronic: stored(body.chronic),
          medicines: stored(body.medicines),
          blood: body.blood,
        },
      );
      const saved = await healthIn(tx, personId);
      if (!saved) throw new Error('health answers not written');
      return { row: saved, previous: before };
    });
    for (const { clinicId, on, patientId } of clinics) {
      if (!on || patientId === null) continue;
      await this.links.run(clinicId, requestId, (tx, actor) =>
        this.told.tell(tx, actor, { accountId, personId, patientId, answers: row, previous }),
      );
    }
    return this.read(patient, personId);
  }

  async share(
    patient: PatientPrincipal,
    personId: string,
    { clinicId, on }: SaveHealthSharing,
    requestId: string,
  ): Promise<PersonHealth> {
    const { accountId } = patient;
    const { own, clinics } = await this.#writable(patient, personId);
    const clinic = clinics.find((c) => c.clinicId === clinicId);
    if (!clinic) throw new NotFoundException();
    const { patientId } = clinic;
    await this.links.run(clinicId, requestId, async (tx, actor) => {
      if (!on) return endSharing(tx, actor, { accountId, personIds: [personId] });
      if (patientId === null) throw new NotFoundException();
      const answers = own ?? {
        allergies: null,
        chronic: null,
        medicines: null,
        blood: null,
        version: 0,
      };
      return this.told.tell(tx, actor, { accountId, personId, patientId, answers });
    });
    return this.read(patient, personId);
  }

  /** How many clinics see somebody's answers, for «حسابي». */
  async countShared(patient: PatientPrincipal): Promise<number> {
    const { books } = await this.links.all(patient);
    let count = 0;
    for (const { clinicId } of books) {
      const rows = await this.links.run(clinicId, 'patient-health', (tx) =>
        sharingsOf(tx, patient.accountId),
      );
      if ([...rows.values()].some((r) => r.shared)) count += 1;
    }
    return count;
  }

  /** 403 for the answers of an adult's own account. */
  async #writable(patient: PatientPrincipal, personId: string) {
    const own = await this.db.withAccount(patient.accountId, async (tx) => {
      if (!(await personsIn(tx)).some((p) => p.id === personId)) throw new NotFoundException();
      return healthIn(tx, personId);
    });
    const { clinics } = await this.#clinicsOf(patient, personId);
    if (clinics.some((c) => c.owner !== null)) throw new ApiError(403, 'forbidden');
    return { own, clinics };
  }

  async #clinicsOf(
    patient: PatientPrincipal,
    personId: string,
  ): Promise<{ clinics: TellsIn[]; unavailable: string[] }> {
    const { accountId } = patient;
    const { books, unavailable } = await this.links.all(patient);
    const clinics: TellsIn[] = [];
    for (const { clinicId, name, links } of books) {
      const link = links.find((l) => l.row.personId === personId);
      if (!link) continue;
      const patientId = link.row.patientId;
      const found = await this.links.run(clinicId, 'patient-health', async (tx) => ({
        on: (await sharingsOf(tx, accountId)).get(personId)?.shared === true,
        owner:
          link.why === 'consent'
            ? ((await linksOfChart(tx, patientId)).find(
                (l) => l.why === 'holder' && l.accountId !== accountId,
              )?.accountId ?? null)
            : null,
      }));
      clinics.push({ clinicId, name, patientId, linkId: link.row.id, ...found });
    }
    return { clinics, unavailable };
  }

  /** What an account says of its own holder. */
  #ofHolder(accountId: string): Promise<HealthRow | null> {
    return this.db.withAccount(accountId, async (tx) => {
      const self = (await personsIn(tx)).find((p) => p.relation === 'self');
      return self ? healthIn(tx, self.id) : null;
    });
  }
}

const view = (
  personId: string,
  row: HealthRow | null,
  of: { clinics: readonly TellsIn[]; unavailable: string[]; readOnly: boolean },
): PersonHealth => ({
  personId,
  allergies: shown(row?.allergies ?? null),
  chronic: shown(row?.chronic ?? null),
  medicines: shown(row?.medicines ?? null),
  blood: row?.blood ?? null,
  readOnly: of.readOnly,
  updatedAt: row?.updatedAt.toISOString() ?? null,
  version: row?.version ?? 0,
  sharedWith: of.clinics.map(({ clinicId, name, on }) => ({ clinicId, name, on })),
  unavailable: of.unavailable,
});
