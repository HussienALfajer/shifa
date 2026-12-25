// «من فتح ملفي» (spec A-11b criterion 26; slice A-11b-04): the day, the role and the clinic of every
// opening of the person's file in 12 months, for whoever sees that file now. Never a member's name.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type FileOpening, type FileOpeningList, OpeningRole } from '@shifa/contracts';
import { z } from 'zod';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { openingsOf } from '../patients/index.ts';
import { LinkBooks } from './link-books.ts';

const PAGE = 100;
const Behind = z.tuple([z.iso.date(), z.uuid(), OpeningRole]);

interface Line extends FileOpening {
  clinicId: string;
}
const keyOf = ({ day, clinicId, role }: Line): string => `${day}|${clinicId}|${role}`;

@Injectable()
export class FileOpenings {
  constructor(
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(LinkBooks) private readonly links: LinkBooks,
  ) {}

  async list(
    { accountId }: PatientPrincipal,
    personId: string,
    cursor: string | undefined,
  ): Promise<FileOpeningList> {
    if (cursor !== undefined && !Behind.safeParse(cursor.split('|')).success) {
      throw new RequestValidationError([{ path: 'query.cursor', code: 'invalid_format' }]);
    }
    const { books, unavailable } = await this.links.all(accountId);
    const open = new Map(
      books.flatMap((book) => {
        const charts = book.links
          .filter((l) => l.row.personId === personId && l.why !== null)
          .map((l) => l.row.patientId);
        return charts.length === 0 ? [] : [[book.clinicId, { name: book.name, charts }] as const];
      }),
    );
    if (open.size === 0) throw new NotFoundException();
    const since = new Date(this.clock.now());
    since.setUTCFullYear(since.getUTCFullYear() - 1);
    const read = await this.links.each([...open.keys()], async (clinicId) => {
      const { name, charts } = open.get(clinicId) ?? { name: '', charts: [] };
      const lines = await this.links.run(clinicId, 'patient-openings', async (tx) => {
        const found = [];
        for (const chart of charts) found.push(...(await openingsOf(tx, chart, since)));
        return found;
      });
      return { name, lines: lines.map((l): Line => ({ ...l, clinicName: name, clinicId })) };
    });
    // The newest day first; within it, clinic by clinic.
    const all = [
      ...new Map(read.books.flatMap((b) => b.lines).map((l) => [keyOf(l), l])).values(),
    ].sort((a, b) => (keyOf(a) < keyOf(b) ? 1 : -1));
    const rest = cursor === undefined ? all : all.filter((l) => keyOf(l) < cursor);
    const page = rest.slice(0, PAGE);
    const last = page.at(-1);
    return {
      items: page.map(({ day, role, clinicName }) => ({ day, role, clinicName })),
      nextCursor: last && rest.length > PAGE ? keyOf(last) : null,
      unavailable: [...new Set([...unavailable, ...read.unavailable])],
    };
  }
}
