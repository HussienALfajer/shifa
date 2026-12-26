// The links of an account over every clinic (spec A-11b criteria 7 to 11, 39; slice A-11b-04): which
// clinics it is linked in, each link with its chart and whether its file is open today. A clinic
// that cannot be read, or is suspended, is named and hides no other. A child's file closes here the
// day it turns 18, before anything of it is read.
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { ChartFile, ChartLink } from '@shifa/contracts';
import { chartLink, type LinkWhy, type Tx } from '@shifa/db';
import { and, asc, eq, isNull } from 'drizzle-orm';
import {
  type PatientReach,
  patientScope,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import { MyPlaces } from '../online-booking/index.ts';
import {
  type AppChart,
  appCharts,
  damascusToday,
  type LinkActor,
  type LinkRow,
  openWhy,
  setFile,
} from '../patients/index.ts';
import { clinicFace, PublishedCopies } from '../public-page/index.ts';

export interface BookLink {
  row: LinkRow;
  chart: AppChart;
  why: LinkWhy | null;
}
export interface LinkBook {
  clinicId: string;
  name: string;
  phone: string | null;
  suspended: boolean;
  links: BookLink[];
}
/** `unavailable`: the names of the clinics that could not be read. */
export interface LinkBookList {
  books: LinkBook[];
  unavailable: string[];
}

export const fileOf = ({ row, why }: Pick<BookLink, 'row' | 'why'>): ChartFile =>
  why !== null ? 'open' : row.fileClosedAt === null ? 'needs_consent' : 'closed';

export const linkView = (book: LinkBook, link: BookLink): ChartLink => ({
  id: link.row.id,
  clinic: { id: book.clinicId, name: book.name, phone: book.phone },
  since: link.row.createdAt.toISOString(),
  file: fileOf(link),
  why: link.why,
  consentAt: link.why === 'consent' ? (link.row.consentAt?.toISOString() ?? null) : null,
});

export const patientActor = (clinicId: string, now: Date, requestId: string): LinkActor => ({
  scope: patientScope({ tenantId: clinicId, actor: 'patient' }),
  requestId,
  now,
});

/** The account's open links in the clinic of `tx`, the first linked first; files that lapsed close. */
export async function linksIn(
  tx: Tx,
  accountId: string,
  today: string,
  actor: LinkActor,
): Promise<BookLink[]> {
  const rows = await tx
    .select()
    .from(chartLink)
    .where(and(eq(chartLink.accountId, accountId), isNull(chartLink.endedAt)))
    .orderBy(asc(chartLink.createdAt), asc(chartLink.id));
  const charts = await appCharts(
    tx,
    rows.map((r) => r.patientId),
  );
  const links: BookLink[] = [];
  for (const row of rows) {
    const chart = charts.get(row.patientId);
    if (!chart) throw new Error('a link without its chart');
    const why = openWhy(row, chart, today);
    const stands =
      row.access === 'file' && why === null
        ? await setFile(tx, actor, row, { why: null, because: 'adult' })
        : row;
    links.push({ row: stands, chart, why });
  }
  return links;
}

@Injectable()
export class LinkBooks {
  readonly #log = new Logger('PatientApp');

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(MyPlaces) private readonly places: MyPlaces,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
  ) {}

  /** Every clinic of the account in reach; one it only booked in has no links. */
  async all(reach: PatientReach, requestId = 'patient-links'): Promise<LinkBookList> {
    return this.each(await this.places.clinics(reach), (clinicId) =>
      this.one(reach.accountId, clinicId, requestId),
    );
  }

  /** `read` of each clinic at once, those that fail named. */
  async each<T extends { name: string }>(
    clinicIds: readonly string[],
    read: (clinicId: string) => Promise<T>,
  ): Promise<{ books: T[]; unavailable: string[] }> {
    const books: T[] = [];
    const unavailable: string[] = [];
    for (const clinicId of clinicIds) {
      try {
        books.push(await read(clinicId));
      } catch (err) {
        this.#log.warn({ err: describeError(err), tenantId: clinicId }, 'clinic not read');
        unavailable.push(await this.nameOf(clinicId));
      }
    }
    return { books, unavailable };
  }

  /** Of a clinic that was found in reach. */
  async one(accountId: string, clinicId: string, requestId: string): Promise<LinkBook> {
    const now = this.clock.now();
    const found = await this.copies.ofClinic(clinicId);
    const actor = patientActor(clinicId, now, requestId);
    return this.tenants.run(actor.scope, async (tx) => {
      const face = await clinicFace(tx, found);
      const links = await linksIn(tx, accountId, damascusToday(this.clock), actor);
      const { name, phone } = face.clinic;
      return { clinicId, name, phone, suspended: face.unavailable, links };
    });
  }

  /** Runs `fn` in the clinic as this patient; for a clinic the account was found in. */
  run<T>(
    clinicId: string,
    requestId: string,
    fn: (tx: Tx, actor: LinkActor) => Promise<T>,
  ): Promise<T> {
    const actor = patientActor(clinicId, this.clock.now(), requestId);
    return this.tenants.run(actor.scope, (tx) => fn(tx, actor));
  }

  /** The clinic and row of one open link of the account; 404 for another's. */
  async find(reach: PatientReach, linkId: string): Promise<{ clinicId: string; row: LinkRow }> {
    for (const clinicId of await this.places.clinics(reach)) {
      const row = await this.run(clinicId, 'patient-links', (tx) =>
        openLinkOf(tx, reach.accountId, linkId),
      );
      if (row) return { clinicId, row };
    }
    throw new NotFoundException();
  }

  /** The name to say a clinic could not be read by; empty when not even that is known. */
  async nameOf(clinicId: string): Promise<string> {
    try {
      const scope: RequestScope = patientScope({ tenantId: clinicId, actor: 'patient' });
      return await this.tenants.read(scope, async (tx) => (await clinicFace(tx, null)).clinic.name);
    } catch {
      return '';
    }
  }
}

export async function openLinkOf(
  tx: Tx,
  accountId: string,
  linkId: string,
): Promise<LinkRow | undefined> {
  const [row] = await tx
    .select()
    .from(chartLink)
    .where(
      and(eq(chartLink.id, linkId), eq(chartLink.accountId, accountId), isNull(chartLink.endedAt)),
    )
    .for('update');
  return row;
}
